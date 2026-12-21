"""Ejecuta R réplicas de un escenario y agrega los resultados (estimaciones con IC, series, histograma)."""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from ..analysis.stats import estimar, replicas_recomendadas
from ..schemas.request import Escenario, _ModeloComun
from ..schemas.response import (
    EscenarioRes,
    EstacionRes,
    Histograma,
    MetricasGlobales,
    Precision,
    SerieCola,
    Series,
    ServidorRes,
)
from .arrivals import tasa_media
from .distributions import media_servicio
from .model import ResultadoReplica, simular_replica

OBJETIVO_PRECISION = 0.05
METRICA_PRECISION = "tiempo_sistema_promedio_min"
_ANCHOS_HIST = (0.5, 1, 2, 5, 10, 15, 20, 30, 60, 120, 240)


@dataclass
class CorridaEscenario:
    resultado: EscenarioRes
    por_replica: dict[str, np.ndarray]
    """Métricas globales, un valor por réplica (para la comparación pareada)."""


def _media(x: list[float]) -> float:
    return float(np.mean(x)) if x else 0.0


def _maximo(x: list[float]) -> float:
    return float(np.max(x)) if x else 0.0


def _metricas_globales(r: ResultadoReplica) -> dict[str, float]:
    T = r.t_fin
    abandonos = r.reneging + r.balking
    return {
        "llegadas": r.llegadas,
        "atendidos": r.atendidos,
        "abandonos": abandonos,
        "abandonos_reneging": r.reneging,
        "abandonos_balking": r.balking,
        "tasa_abandono": abandonos / r.llegadas if r.llegadas else 0.0,
        "espera_promedio_min": _media(r.esperas),
        "espera_maxima_min": _maximo(r.esperas),
        "tiempo_sistema_promedio_min": _media(r.tiempos_sistema),
        "bloqueo_promedio_min": _media(r.bloqueos),
        "cola_promedio": r.cola_total.promedio(T),
        "cola_maxima": r.cola_total.maximo,
        "tiempo_total_sim_min": T,
    }


def _histograma(valores: list[float]) -> Histograma:
    if not valores:
        return Histograma(bordes=[0.0, 1.0], frecuencias=[0])
    vmax = max(valores)
    ancho = next((a for a in _ANCHOS_HIST if a >= vmax / 20), _ANCHOS_HIST[-1])
    n = max(1, math.ceil(vmax / ancho))  # np.histogram incluye el borde derecho en el último intervalo
    bordes = np.arange(n + 1) * ancho
    frec, _ = np.histogram(valores, bins=bordes)
    return Histograma(bordes=[float(b) for b in bordes], frecuencias=[int(f) for f in frec])


def ejecutar_escenario(modelo: _ModeloComun, escenario: Escenario) -> CorridaEscenario:
    sim = modelo.simulacion
    conf = sim.confianza
    reps = [simular_replica(modelo, escenario, r) for r in range(sim.replicas)]

    # --- métricas globales ---------------------------------------------------------------------
    filas = [_metricas_globales(r) for r in reps]
    por_replica = {k: np.array([f[k] for f in filas], dtype=float) for k in filas[0]}
    metricas = MetricasGlobales(**{k: estimar(v, conf) for k, v in por_replica.items()})

    # --- métricas por estación -----------------------------------------------------------------
    lam = tasa_media(modelo.llegadas.tramos_efectivos(sim.horizonte_min), sim.horizonte_min)
    por_estacion: list[EstacionRes] = []
    for j, cfg in enumerate(escenario.estaciones):
        ests = [r.estaciones[j] for r in reps]
        Ts = [r.t_fin for r in reps]
        c = cfg.servidores
        servidores = [
            ServidorRes(
                id=f"{cfg.id}-{k + 1}",
                utilizacion=estimar([e.ocupado[k] / T for e, T in zip(ests, Ts)], conf),
                fraccion_bloqueo=estimar([e.bloqueado[k] / T for e, T in zip(ests, Ts)], conf),
            )
            for k in range(c)
        ]
        por_estacion.append(
            EstacionRes(
                id=cfg.id,
                nombre=cfg.nombre or cfg.id,
                servidores_n=c,
                buffer=cfg.buffer,
                atendidos=estimar([e.atendidos for e in ests], conf),
                espera_promedio_min=estimar([_media(e.esperas) for e in ests], conf),
                espera_maxima_min=estimar([_maximo(e.esperas) for e in ests], conf),
                cola_promedio=estimar([e.cola.promedio(T) for e, T in zip(ests, Ts)], conf),
                cola_maxima=estimar([e.cola.maximo for e in ests], conf),
                utilizacion=estimar([sum(e.ocupado) / (c * T) for e, T in zip(ests, Ts)], conf),
                fraccion_bloqueo=estimar([sum(e.bloqueado) / (c * T) for e, T in zip(ests, Ts)], conf),
                carga_teorica=lam * media_servicio(cfg.servicio, modelo.vehiculos.prob_diesel) / c,
                servidores=servidores,
            )
        )

    # --- series temporales (promedio entre réplicas) -------------------------------------------
    paso = sim.paso_serie_min
    t_max = max(r.t_fin for r in reps)
    rejilla = np.arange(0.0, math.ceil(t_max / paso) * paso + paso / 2, paso)
    serie = SerieCola(
        t_min=[round(float(t), 3) for t in rejilla],
        total=np.round(np.mean([r.cola_total.muestrear(rejilla) for r in reps], axis=0), 3).tolist(),
        por_estacion={
            cfg.id: np.round(
                np.mean([r.estaciones[j].cola.muestrear(rejilla) for r in reps], axis=0), 3
            ).tolist()
            for j, cfg in enumerate(escenario.estaciones)
        },
    )
    esperas = [w for r in reps for w in r.esperas]

    rel, r_rec = replicas_recomendadas(por_replica[METRICA_PRECISION], conf, OBJETIVO_PRECISION)
    resultado = EscenarioRes(
        id=escenario.id,
        nombre=escenario.nombre,
        descripcion=escenario.descripcion,
        servidores_totales=escenario.servidores_totales,
        metricas=metricas,
        por_estacion=por_estacion,
        series=Series(cola_vs_tiempo=serie, histograma_espera=_histograma(esperas)),
        precision=Precision(
            metrica=METRICA_PRECISION,
            semiamplitud_relativa=rel,
            objetivo=OBJETIVO_PRECISION,
            replicas_recomendadas=r_rec,
        ),
    )
    return CorridaEscenario(resultado=resultado, por_replica=por_replica)
