"""Modelo DES del centro de revisión técnica vehicular (RTV).

Red de colas en serie (tándem) con estaciones multiservidor:

    llegada -> [Caja] -> [Inspección visual] -> [Frenos] -> [Gases] -> salida

Reglas:
* Abandono (reneging): solo en la cola de la PRIMERA estación. Cada vehículo trae una paciencia P;
  si no empieza a ser atendido antes de llegada + P, se retira. Una vez pagado ya no abandona.
* Desistimiento (balking, opcional): si al llegar la cola de entrada tiene >= umbral vehículos,
  el vehículo no entra. También desiste si la primera estación tiene capacidad finita y está llena.
* Bloqueo después del servicio (BAS): la estación i tiene c_i servidores y un buffer B_i delante.
  Al terminar en i, el vehículo solo avanza si en i+1 hay sitio (N_{i+1} < c_{i+1} + B_{i+1});
  si no, sigue ocupando su servidor en i (estado "bloqueado") hasta que se libere un lugar.
  En una línea en serie sin ciclos esto no puede producir interbloqueo (deadlock).
* Simulación terminante: se admiten llegadas en [0, T); los vehículos que ya entraron terminan.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import simpy

from ..schemas.request import Abandono, Escenario, Estacion, _ModeloComun
from .arrivals import generar_llegadas
from .distributions import crear_muestreador, flujo
from .monitors import NivelTiempo


@dataclass(slots=True)
class Vehiculo:
    id: int
    llegada: float
    diesel: bool
    paciencia: float
    servicio: list[float]


class EstacionSim:
    def __init__(self, env: simpy.Environment, cfg: Estacion) -> None:
        self.id = cfg.id
        self.nombre = cfg.nombre or cfg.id
        self.c = cfg.servidores
        self.buffer = cfg.buffer
        # Cada servidor es una ficha identificable: permite medir la utilización de CADA servidor.
        self.servidores = simpy.Store(env)
        self.servidores.items.extend(range(self.c))
        # Fichas de admisión: limitan los vehículos presentes (en cola + en servicio + bloqueados).
        self.admision = simpy.Resource(env, capacity=self.c + cfg.buffer) if cfg.buffer is not None else None
        self.cola = NivelTiempo()
        self.ocupado = [0.0] * self.c
        self.bloqueado = [0.0] * self.c
        self.esperas: list[float] = []
        self.entradas: list[float] = []  # instante en que cada vehículo llegó a la estación (paralela a esperas)
        self.atendidos = 0


@dataclass
class ResultadoReplica:
    horizonte: float
    llegadas: int = 0
    reneging: int = 0
    balking: int = 0
    esperas: list[float] = field(default_factory=list)          # vehículos atendidos
    tiempos_sistema: list[float] = field(default_factory=list)  # vehículos atendidos
    bloqueos: list[float] = field(default_factory=list)         # vehículos atendidos
    t_ultimo: float = 0.0
    estaciones: list[EstacionSim] = field(default_factory=list)
    cola_total: NivelTiempo = field(default_factory=NivelTiempo)

    @property
    def atendidos(self) -> int:
        return len(self.tiempos_sistema)

    @property
    def t_fin(self) -> float:
        return max(self.horizonte, self.t_ultimo)


class ModeloRTV:
    def __init__(self, env: simpy.Environment, escenario: Escenario, abandono: Abandono, horizonte: float):
        self.env = env
        self.est = [EstacionSim(env, e) for e in escenario.estaciones]
        self.reneging_activo = abandono.activo
        self.balk_umbral = abandono.balking_umbral if abandono.activo else None
        self.res = ResultadoReplica(horizonte=horizonte, estaciones=self.est)

    # -- utilidades -------------------------------------------------------------------------------
    def _cola(self, est: EstacionSim, delta: int) -> None:
        est.cola.cambiar(self.env.now, delta)
        self.res.cola_total.cambiar(self.env.now, delta)

    def _fin(self) -> None:
        if self.env.now > self.res.t_ultimo:
            self.res.t_ultimo = self.env.now

    # -- procesos ---------------------------------------------------------------------------------
    def fuente(self, vehiculos: list[Vehiculo]):
        for v in vehiculos:
            yield self.env.timeout(v.llegada - self.env.now)
            self.res.llegadas += 1
            self.env.process(self.vehiculo(v))

    def vehiculo(self, v: Vehiculo):
        env, res = self.env, self.res
        e0 = self.est[0]

        # Desistimiento al llegar (balking) o por capacidad finita de la entrada.
        if self.balk_umbral is not None and e0.cola.valor >= self.balk_umbral:
            res.balking += 1
            self._fin()
            return
        adm = None
        if e0.admision is not None:
            if e0.admision.count >= e0.admision.capacity:
                res.balking += 1
                self._fin()
                return
            adm = e0.admision.request()
            yield adm

        espera = bloqueo = 0.0
        prev: EstacionSim | None = None
        srv_prev = -1
        fin_serv_prev = 0.0
        adm_prev = None

        for i, est in enumerate(self.est):
            if prev is not None:
                # BAS: se conserva el servidor de la estación anterior hasta tener sitio en ésta.
                adm = None
                if est.admision is not None:
                    adm = est.admision.request()
                    yield adm
                b = env.now - fin_serv_prev
                prev.bloqueado[srv_prev] += b
                bloqueo += b
                prev.servidores.put(srv_prev)
                if adm_prev is not None:
                    prev.admision.release(adm_prev)

            t_cola = env.now
            pedido = est.servidores.get()
            # Solo cuenta en la cola quien realmente espera (si hay servidor libre, se atiende ya).
            espero = not pedido.triggered
            if espero:
                self._cola(est, +1)
            if espero and i == 0 and self.reneging_activo:
                yield pedido | env.timeout(v.paciencia)
                if not pedido.triggered:  # se agotó la paciencia antes de ser atendido
                    pedido.cancel()
                    self._cola(est, -1)
                    if adm is not None:
                        est.admision.release(adm)
                    res.reneging += 1
                    self._fin()
                    return
            else:
                yield pedido
            srv = pedido.value
            if espero:
                self._cola(est, -1)
            w = env.now - t_cola
            espera += w
            est.esperas.append(w)
            est.entradas.append(t_cola)

            inicio = env.now
            yield env.timeout(v.servicio[i])
            est.ocupado[srv] += env.now - inicio
            est.atendidos += 1
            prev, srv_prev, fin_serv_prev, adm_prev = est, srv, env.now, adm

        # Salida del sistema: la última estación nunca está bloqueada.
        prev.servidores.put(srv_prev)
        if adm_prev is not None:
            prev.admision.release(adm_prev)
        res.esperas.append(espera)
        res.tiempos_sistema.append(env.now - v.llegada)
        res.bloqueos.append(bloqueo)
        self._fin()


def generar_vehiculos(modelo: _ModeloComun, escenario: Escenario, replica: int) -> list[Vehiculo]:
    """Pre-genera todos los vehículos de la réplica con flujos independientes (CRN)."""
    sim = modelo.simulacion
    T = sim.horizonte_min
    tramos = modelo.llegadas.tramos_efectivos(T)
    tiempos = generar_llegadas(tramos, T, flujo(sim.semilla, replica, "llegadas"))

    rng_comb = flujo(sim.semilla, replica, "combustible")
    paciencia = crear_muestreador(modelo.abandono.paciencia, flujo(sim.semilla, replica, "paciencia"))
    servicios = [
        crear_muestreador(e.servicio, flujo(sim.semilla, replica, f"servicio:{e.id}"))
        for e in escenario.estaciones
    ]
    p_diesel = modelo.vehiculos.prob_diesel
    vehiculos = []
    for j, t in enumerate(tiempos):
        diesel = bool(rng_comb.random() < p_diesel)
        vehiculos.append(
            Vehiculo(
                id=j,
                llegada=t,
                diesel=diesel,
                paciencia=paciencia(diesel),
                servicio=[s(diesel) for s in servicios],
            )
        )
    return vehiculos


def simular_replica(modelo: _ModeloComun, escenario: Escenario, replica: int) -> ResultadoReplica:
    env = simpy.Environment()
    rtv = ModeloRTV(env, escenario, modelo.abandono, modelo.simulacion.horizonte_min)
    env.process(rtv.fuente(generar_vehiculos(modelo, escenario, replica)))
    env.run()
    return rtv.res
