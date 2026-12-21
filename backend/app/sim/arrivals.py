"""Generación de llegadas: proceso de Poisson no homogéneo (NHPP) por *thinning* (Lewis-Shedler)."""
from __future__ import annotations

import numpy as np

from ..schemas.request import Tramo


def tasa_en(t: float, tramos: list[Tramo]) -> float:
    """lambda(t) en vehículos/minuto (0 fuera de los tramos)."""
    for tr in tramos:
        if tr.desde_min <= t < tr.hasta_min:
            return tr.lambda_h / 60.0
    return 0.0


def tasa_media(tramos: list[Tramo], horizonte_min: float) -> float:
    """Tasa media en vehículos/minuto sobre [0, horizonte)."""
    if horizonte_min <= 0:
        return 0.0
    total = 0.0
    for tr in tramos:
        a, b = max(0.0, tr.desde_min), min(horizonte_min, tr.hasta_min)
        if b > a:
            total += (tr.lambda_h / 60.0) * (b - a)
    return total / horizonte_min


def generar_llegadas(tramos: list[Tramo], horizonte_min: float, rng: np.random.Generator) -> list[float]:
    """Instantes de llegada en [0, horizonte_min).

    Thinning: se generan candidatos con tasa constante lambda* = max lambda(t) y cada candidato en t
    se acepta con probabilidad lambda(t) / lambda*.
    """
    lam_max = max((tr.lambda_h / 60.0 for tr in tramos), default=0.0)
    if lam_max <= 0:
        return []
    llegadas: list[float] = []
    t = 0.0
    while True:
        t += rng.exponential(1.0 / lam_max)
        if t >= horizonte_min:
            break
        if rng.random() <= tasa_en(t, tramos) / lam_max:
            llegadas.append(t)
    return llegadas
