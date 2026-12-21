"""Resultados analíticos de colas M/M/c, usados para VALIDAR el motor de simulación.

En una red de Jackson en serie (llegadas Poisson, servicios exponenciales, colas ilimitadas, sin
abandono) cada estación se comporta como una cola M/M/c independiente con la misma tasa lambda.
"""
from __future__ import annotations

import math


def erlang_c(c: int, a: float) -> float:
    """Probabilidad de esperar P(W > 0) en M/M/c con carga ofrecida a = lambda/mu (Erlang)."""
    rho = a / c
    if rho >= 1:
        return 1.0
    suma = sum(a**k / math.factorial(k) for k in range(c))
    ultimo = a**c / (math.factorial(c) * (1 - rho))
    return ultimo / (suma + ultimo)


def mmc(lam: float, media_servicio: float, c: int) -> dict[str, float]:
    """Medidas de estado estable de M/M/c. Tiempos en las mismas unidades que 1/lam."""
    mu = 1.0 / media_servicio
    a = lam / mu
    rho = a / c
    if rho >= 1:
        raise ValueError("sistema inestable (rho >= 1)")
    pw = erlang_c(c, a)
    wq = pw / (c * mu - lam)
    return {"rho": rho, "p_espera": pw, "Wq": wq, "Lq": lam * wq, "W": wq + media_servicio}
