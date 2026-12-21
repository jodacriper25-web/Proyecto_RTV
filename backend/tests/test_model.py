"""Verificación del modelo: invariantes, abandono, bloqueo y números aleatorios comunes."""
import pytest

from app.schemas.request import SimulateRequest
from app.sim.model import generar_vehiculos, simular_replica

from .conftest import simulate_req


def _req(base, **cambios) -> SimulateRequest:
    r = simulate_req(base, replicas=1)
    datos = r.model_dump()
    for ruta, valor in cambios.items():
        obj = datos
        *partes, ultima = ruta.split("__")
        for p in partes:
            obj = obj[int(p)] if p.isdigit() else obj[p]
        obj[ultima] = valor
    return SimulateRequest.model_validate(datos)


@pytest.mark.parametrize("rep", range(10))
def test_conservacion_de_vehiculos(default_req, rep):
    req = simulate_req(default_req)
    r = simular_replica(req, req.escenario, rep)
    assert r.llegadas == r.atendidos + r.reneging + r.balking
    # Cada atendido pasó por todas las estaciones
    assert all(e.atendidos == r.atendidos for e in r.estaciones[1:])
    # Al final no queda nadie en cola
    assert r.cola_total.valor == 0
    assert r.t_fin >= req.simulacion.horizonte_min


def test_tiempo_en_sistema_descompuesto(default_req):
    """W = espera + bloqueo + servicio, para cada vehículo atendido (identidad de la trayectoria)."""
    req = simulate_req(default_req)
    r = simular_replica(req, req.escenario, 0)
    servicio_total = sum(sum(e.ocupado) for e in r.estaciones)
    assert sum(r.tiempos_sistema) == pytest.approx(sum(r.esperas) + sum(r.bloqueos) + servicio_total)


def test_sin_abandono_si_esta_desactivado(default_req):
    req = _req(default_req, abandono__activo=False)
    for rep in range(5):
        r = simular_replica(req, req.escenario, rep)
        assert r.reneging == 0 and r.balking == 0
        assert r.atendidos == r.llegadas


def test_paciencia_cero_casi_todos_abandonan(default_req):
    """Con paciencia 0 solo entra quien encuentra la caja libre al llegar."""
    req = _req(default_req, abandono__paciencia={"dist": "determinista", "valor": 0}, abandono__balking_umbral=None)
    r = simular_replica(req, req.escenario, 0)
    assert r.reneging > 0
    assert max(r.estaciones[0].esperas) == 0


def test_balking_por_umbral(default_req):
    req = _req(default_req, abandono__balking_umbral=1,
               abandono__paciencia={"dist": "determinista", "valor": 10_000})
    r = simular_replica(req, req.escenario, 0)
    assert r.balking > 0
    assert r.estaciones[0].cola.maximo <= 1
    assert r.reneging == 0


def test_buffer_limita_la_cola_y_genera_bloqueo(default_req):
    req = _req(default_req, escenario__estaciones__3__buffer=0, escenario__estaciones__2__buffer=0)
    total_bloqueo = 0.0
    for rep in range(5):
        r = simular_replica(req, req.escenario, rep)
        assert r.estaciones[2].cola.maximo == 0  # frenos: buffer 0 => nunca hay cola delante
        assert r.estaciones[3].cola.maximo == 0
        total_bloqueo += sum(r.estaciones[2].bloqueado) + sum(r.estaciones[1].bloqueado)
    assert total_bloqueo > 0


def test_buffer_ilimitado_no_bloquea(default_req):
    datos = simulate_req(default_req, replicas=1).model_dump()
    for e in datos["escenario"]["estaciones"]:
        e["buffer"] = None
    req = SimulateRequest.model_validate(datos)
    r = simular_replica(req, req.escenario, 0)
    assert sum(r.bloqueos) == 0


def test_numeros_aleatorios_comunes_entre_escenarios(default_req):
    """Mismos vehículos (llegadas, combustible, servicios) en escenarios distintos con la misma semilla."""
    a, c = default_req.escenarios[0], default_req.escenarios[2]
    va = generar_vehiculos(default_req, a, 3)
    vc = generar_vehiculos(default_req, c, 3)
    assert [(v.llegada, v.diesel, v.paciencia, v.servicio) for v in va] == \
           [(v.llegada, v.diesel, v.paciencia, v.servicio) for v in vc]


def test_reproducible_con_la_misma_semilla(default_req):
    req = simulate_req(default_req)
    r1 = simular_replica(req, req.escenario, 0)
    r2 = simular_replica(req, req.escenario, 0)
    assert r1.tiempos_sistema == r2.tiempos_sistema and r1.reneging == r2.reneging


def test_mas_servidores_en_cuello_de_botella_reduce_espera(default_req):
    from app.sim.runner import ejecutar_escenario
    req = default_req.model_copy(update={"simulacion": default_req.simulacion.model_copy(update={"replicas": 15})})
    base = ejecutar_escenario(req, req.escenarios[0]).resultado.metricas
    mejor = ejecutar_escenario(req, req.escenarios[2]).resultado.metricas
    assert mejor.espera_promedio_min.media < base.espera_promedio_min.media
    assert mejor.tiempo_sistema_promedio_min.media < base.tiempo_sistema_promedio_min.media
