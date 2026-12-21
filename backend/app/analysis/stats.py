"""Estadística de salida: intervalos de confianza entre réplicas y comparación pareada (CRN)."""
from __future__ import annotations

import math

import numpy as np
from scipy import stats

from ..schemas.response import Estimado


def semiamplitud(x: np.ndarray, confianza: float) -> float:
    """h = t_{R-1, 1-alpha/2} * s / sqrt(R)."""
    n = len(x)
    if n < 2:
        return 0.0
    s = float(np.std(x, ddof=1))
    return float(stats.t.ppf(0.5 + confianza / 2.0, n - 1)) * s / math.sqrt(n)


def estimar(valores, confianza: float) -> Estimado:
    x = np.asarray(valores, dtype=float)
    media = float(np.mean(x))
    h = semiamplitud(x, confianza)
    return Estimado(
        media=media,
        ic=(media - h, media + h),
        desv=float(np.std(x, ddof=1)) if len(x) > 1 else 0.0,
        min=float(np.min(x)),
        max=float(np.max(x)),
    )


def diferencia_pareada(a, b, confianza: float) -> tuple[float, tuple[float, float], bool]:
    """IC t pareado para E[A - B]. Es válido porque A y B usan los mismos números aleatorios por réplica.

    Devuelve (media de la diferencia, IC, significativa = el IC no contiene 0).
    """
    d = np.asarray(a, dtype=float) - np.asarray(b, dtype=float)
    m = float(np.mean(d))
    h = semiamplitud(d, confianza)
    lo, hi = m - h, m + h
    significativa = len(d) >= 2 and (lo > 0 or hi < 0)
    return m, (lo, hi), significativa


def replicas_recomendadas(x, confianza: float, objetivo_rel: float = 0.05) -> tuple[float, int]:
    """Semiamplitud relativa actual y réplicas necesarias para alcanzar `objetivo_rel`.

    R* = ceil(R * (h / (objetivo_rel * |media|))^2)   (Law & Kelton, aproximación).
    """
    x = np.asarray(x, dtype=float)
    n = len(x)
    media = abs(float(np.mean(x)))
    if n < 2 or media == 0:
        return 0.0, n
    h = semiamplitud(x, confianza)
    rel = h / media
    return rel, max(n, math.ceil(n * (rel / objetivo_rel) ** 2))
