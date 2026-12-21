"""Distribuciones de probabilidad admitidas por el contrato (unión discriminada por `dist`).

Todos los parámetros de tiempo están en MINUTOS.
"""
from __future__ import annotations

from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator


class _Base(BaseModel):
    model_config = ConfigDict(extra="forbid")

    def media_teorica(self) -> float:  # pragma: no cover - se sobrescribe
        raise NotImplementedError


class Exponencial(_Base):
    dist: Literal["exponencial"] = "exponencial"
    media: float = Field(gt=0, description="Media (min)")

    def media_teorica(self) -> float:
        return self.media


class Triangular(_Base):
    dist: Literal["triangular"] = "triangular"
    min: float = Field(ge=0)
    moda: float = Field(ge=0)
    max: float = Field(gt=0)

    @model_validator(mode="after")
    def _orden(self) -> "Triangular":
        if not (self.min <= self.moda <= self.max) or self.min >= self.max:
            raise ValueError("triangular requiere min <= moda <= max y min < max")
        return self

    def media_teorica(self) -> float:
        return (self.min + self.moda + self.max) / 3.0


class Lognormal(_Base):
    """Parametrizada por la media y desviación de la variable (no del logaritmo)."""

    dist: Literal["lognormal"] = "lognormal"
    media: float = Field(gt=0)
    desv: float = Field(gt=0)

    def media_teorica(self) -> float:
        return self.media


class Erlang(_Base):
    dist: Literal["erlang"] = "erlang"
    k: int = Field(ge=1, le=50, description="Número de fases")
    media: float = Field(gt=0)

    def media_teorica(self) -> float:
        return self.media


class Uniforme(_Base):
    dist: Literal["uniforme"] = "uniforme"
    min: float = Field(ge=0)
    max: float = Field(gt=0)

    @model_validator(mode="after")
    def _orden(self) -> "Uniforme":
        if self.min >= self.max:
            raise ValueError("uniforme requiere min < max")
        return self

    def media_teorica(self) -> float:
        return (self.min + self.max) / 2.0


class NormalTruncada(_Base):
    """Normal truncada por la izquierda en `min` (por defecto 0): se re-muestrea por rechazo."""

    dist: Literal["normal_trunc"] = "normal_trunc"
    media: float = Field(gt=0)
    desv: float = Field(gt=0)
    min: float = Field(default=0.0, ge=0)

    @model_validator(mode="after")
    def _rango(self) -> "NormalTruncada":
        if self.min >= self.media + 3 * self.desv:
            raise ValueError("normal_trunc: 'min' deja casi sin masa a la distribución")
        return self

    def media_teorica(self) -> float:
        from scipy.stats import truncnorm

        a = (self.min - self.media) / self.desv
        return float(truncnorm.mean(a, float("inf"), loc=self.media, scale=self.desv))


class Determinista(_Base):
    dist: Literal["determinista"] = "determinista"
    valor: float = Field(ge=0)

    def media_teorica(self) -> float:
        return self.valor


DistSimple = Annotated[
    Union[Exponencial, Triangular, Lognormal, Erlang, Uniforme, NormalTruncada, Determinista],
    Field(discriminator="dist"),
]


class PorCombustible(_Base):
    """Tiempo de servicio que depende del combustible del vehículo (p. ej. estación de gases)."""

    dist: Literal["por_combustible"] = "por_combustible"
    gasolina: DistSimple
    diesel: DistSimple

    def media_teorica(self, prob_diesel: float = 0.0) -> float:  # type: ignore[override]
        return (1 - prob_diesel) * self.gasolina.media_teorica() + prob_diesel * self.diesel.media_teorica()


Distribucion = Annotated[
    Union[Exponencial, Triangular, Lognormal, Erlang, Uniforme, NormalTruncada, Determinista, PorCombustible],
    Field(discriminator="dist"),
]
