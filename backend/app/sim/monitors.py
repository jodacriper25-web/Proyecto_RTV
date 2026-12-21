"""Estadísticos ponderados en el tiempo (p. ej. longitud de cola L(t))."""
from __future__ import annotations

import numpy as np


class NivelTiempo:
    """Registra una función escalonada L(t) y su integral.

    Promedio temporal: (1/T) * integral_0^T L(t) dt.
    """

    __slots__ = ("_t", "_v", "_area", "maximo", "tiempos", "valores")

    def __init__(self) -> None:
        self._t = 0.0
        self._v = 0
        self._area = 0.0
        self.maximo = 0
        self.tiempos: list[float] = [0.0]
        self.valores: list[int] = [0]

    @property
    def valor(self) -> int:
        return self._v

    def cambiar(self, t: float, delta: int) -> None:
        self._area += self._v * (t - self._t)
        self._t = t
        self._v += delta
        if self._v > self.maximo:
            self.maximo = self._v
        if self.tiempos[-1] == t:
            self.valores[-1] = self._v
        else:
            self.tiempos.append(t)
            self.valores.append(self._v)

    def area_hasta(self, T: float) -> float:
        return self._area + self._v * max(0.0, T - self._t)

    def promedio(self, T: float) -> float:
        return self.area_hasta(T) / T if T > 0 else 0.0

    def muestrear(self, rejilla: np.ndarray) -> np.ndarray:
        """Valor de L(t) en cada instante de la rejilla (función continua por la derecha)."""
        idx = np.searchsorted(np.asarray(self.tiempos), rejilla, side="right") - 1
        return np.asarray(self.valores, dtype=float)[np.clip(idx, 0, None)]
