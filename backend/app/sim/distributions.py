"""Muestreadores de variables aleatorias y flujos independientes de números aleatorios.

Cada fuente de aleatoriedad (llegadas, combustible, paciencia, servicio de cada estación) usa su
propio generador, derivado de (semilla, réplica, nombre del flujo). Así, dos escenarios simulados
con la misma semilla reciben exactamente los mismos vehículos, con los mismos tiempos de servicio:
es la técnica de números aleatorios comunes (CRN), que reduce la varianza de las diferencias.
"""
from __future__ import annotations

import math
import zlib
from typing import Callable

import numpy as np

from ..schemas.distributions import (
    Determinista,
    Erlang,
    Exponencial,
    Lognormal,
    NormalTruncada,
    PorCombustible,
    Triangular,
    Uniforme,
)

Muestreador = Callable[[bool], float]
"""Recibe `es_diesel` y devuelve un tiempo (min) >= 0."""


def flujo(semilla: int, replica: int, nombre: str) -> np.random.Generator:
    clave = zlib.crc32(nombre.encode("utf-8"))
    return np.random.default_rng(np.random.SeedSequence(entropy=semilla, spawn_key=(replica, clave)))


def _simple(dist, rng: np.random.Generator) -> Callable[[], float]:
    if isinstance(dist, Exponencial):
        return lambda: float(rng.exponential(dist.media))
    if isinstance(dist, Triangular):
        if dist.min == dist.max:
            return lambda: float(dist.min)
        return lambda: float(rng.triangular(dist.min, dist.moda, dist.max))
    if isinstance(dist, Lognormal):
        sigma2 = math.log(1.0 + (dist.desv / dist.media) ** 2)
        mu = math.log(dist.media) - sigma2 / 2.0
        sigma = math.sqrt(sigma2)
        return lambda: float(rng.lognormal(mu, sigma))
    if isinstance(dist, Erlang):
        return lambda: float(rng.gamma(dist.k, dist.media / dist.k))
    if isinstance(dist, Uniforme):
        return lambda: float(rng.uniform(dist.min, dist.max))
    if isinstance(dist, NormalTruncada):
        def _nt() -> float:
            for _ in range(1000):
                x = rng.normal(dist.media, dist.desv)
                if x >= dist.min:
                    return float(x)
            return float(max(dist.min, dist.media))  # salvaguarda, prácticamente inalcanzable
        return _nt
    if isinstance(dist, Determinista):
        return lambda: float(dist.valor)
    raise TypeError(f"distribución no soportada: {type(dist).__name__}")


def crear_muestreador(dist, rng: np.random.Generator) -> Muestreador:
    if isinstance(dist, PorCombustible):
        gas = _simple(dist.gasolina, rng)
        die = _simple(dist.diesel, rng)
        return lambda es_diesel: die() if es_diesel else gas()
    f = _simple(dist, rng)
    return lambda _es_diesel: f()


def media_servicio(dist, prob_diesel: float) -> float:
    if isinstance(dist, PorCombustible):
        return dist.media_teorica(prob_diesel)
    return dist.media_teorica()
