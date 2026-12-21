"""Contrato de entrada de la API (peticiones)."""
from __future__ import annotations

import re
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .distributions import Distribucion, DistSimple, Exponencial

_HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
_ID = r"^[a-zA-Z0-9_-]{1,32}$"


def hhmm_a_min(valor: str) -> int:
    h, m = valor.split(":")
    return int(h) * 60 + int(m)


class _Base(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SimulacionCfg(_Base):
    apertura: str = Field(default="08:00", description="Hora de apertura HH:MM")
    cierre_admision: str = Field(default="17:00", description="Última hora en que se admiten vehículos HH:MM")
    replicas: int = Field(default=80, ge=1, le=500)
    semilla: int = Field(default=12345, ge=0, le=2**32 - 1)
    confianza: float = Field(default=0.95, gt=0.5, lt=1.0)
    paso_serie_min: float = Field(default=5.0, gt=0, le=60, description="Resolución de las series temporales")

    @field_validator("apertura", "cierre_admision")
    @classmethod
    def _formato(cls, v: str) -> str:
        if not _HHMM.match(v):
            raise ValueError("formato de hora inválido, use HH:MM")
        return v

    @model_validator(mode="after")
    def _orden(self) -> "SimulacionCfg":
        if self.horizonte_min <= 0:
            raise ValueError("cierre_admision debe ser posterior a apertura")
        return self

    @property
    def horizonte_min(self) -> float:
        """Duración del período de admisión T (min)."""
        return float(hhmm_a_min(self.cierre_admision) - hhmm_a_min(self.apertura))


class Tramo(_Base):
    desde_min: float = Field(ge=0, description="Inicio del tramo, minutos desde la apertura")
    hasta_min: float = Field(gt=0)
    lambda_h: float = Field(ge=0, le=1000, description="Tasa de llegada (vehículos/hora)")

    @model_validator(mode="after")
    def _orden(self) -> "Tramo":
        if self.hasta_min <= self.desde_min:
            raise ValueError("tramo: hasta_min debe ser mayor que desde_min")
        return self


class Llegadas(_Base):
    tipo: Literal["nhpp", "poisson"] = "nhpp"
    tramos: Optional[list[Tramo]] = Field(default=None, description="Solo para tipo 'nhpp'")
    lambda_h: Optional[float] = Field(default=None, ge=0, le=1000, description="Solo para tipo 'poisson'")

    @model_validator(mode="after")
    def _coherencia(self) -> "Llegadas":
        if self.tipo == "nhpp":
            if not self.tramos:
                raise ValueError("llegadas 'nhpp' requiere 'tramos'")
            orden = sorted(self.tramos, key=lambda t: t.desde_min)
            for a, b in zip(orden, orden[1:]):
                if b.desde_min < a.hasta_min:
                    raise ValueError("los tramos de llegada no deben solaparse")
        elif self.lambda_h is None:
            raise ValueError("llegadas 'poisson' requiere 'lambda_h'")
        return self

    def tramos_efectivos(self, horizonte_min: float) -> list[Tramo]:
        if self.tipo == "poisson":
            return [Tramo(desde_min=0, hasta_min=horizonte_min, lambda_h=self.lambda_h or 0.0)]
        return sorted(self.tramos or [], key=lambda t: t.desde_min)


class Vehiculos(_Base):
    prob_diesel: float = Field(default=0.30, ge=0, le=1)


class Abandono(_Base):
    activo: bool = True
    paciencia: DistSimple = Field(
        default_factory=lambda: Exponencial(media=30.0),
        description="Tiempo máximo que un vehículo tolera en la cola de entrada (min)",
    )
    balking_umbral: Optional[int] = Field(
        default=None, ge=1, le=500,
        description="Si la cola de entrada tiene >= umbral vehículos, el que llega desiste. null = desactivado",
    )


class Estacion(_Base):
    id: str = Field(pattern=_ID)
    nombre: Optional[str] = None
    servidores: int = Field(ge=1, le=20)
    buffer: Optional[int] = Field(
        default=None, ge=0, le=200,
        description="Espacios de espera delante de la estación. null = ilimitado (sin bloqueo aguas arriba)",
    )
    servicio: Distribucion


class Escenario(_Base):
    id: str = Field(pattern=_ID)
    nombre: str = Field(min_length=1, max_length=60)
    descripcion: Optional[str] = Field(default=None, max_length=300)
    estaciones: list[Estacion] = Field(min_length=1, max_length=10)

    @model_validator(mode="after")
    def _ids_unicos(self) -> "Escenario":
        ids = [e.id for e in self.estaciones]
        if len(ids) != len(set(ids)):
            raise ValueError(f"escenario '{self.id}': ids de estación repetidos")
        return self

    @property
    def servidores_totales(self) -> int:
        return sum(e.servidores for e in self.estaciones)


class Pesos(_Base):
    """Pesos del puntaje compuesto (todas las métricas: menor es mejor)."""

    tiempo_sistema: float = Field(default=0.30, ge=0)
    tasa_abandono: float = Field(default=0.30, ge=0)
    espera_promedio: float = Field(default=0.20, ge=0)
    espera_maxima: float = Field(default=0.10, ge=0)
    cola_promedio: float = Field(default=0.10, ge=0)

    @model_validator(mode="after")
    def _no_nulos(self) -> "Pesos":
        if sum(self.model_dump().values()) <= 0:
            raise ValueError("al menos un peso debe ser > 0")
        return self


class ComparacionCfg(_Base):
    pesos: Pesos = Field(default_factory=Pesos)


class _ModeloComun(_Base):
    simulacion: SimulacionCfg = Field(default_factory=SimulacionCfg)
    llegadas: Llegadas
    vehiculos: Vehiculos = Field(default_factory=Vehiculos)
    abandono: Abandono = Field(default_factory=Abandono)


class SimulateRequest(_ModeloComun):
    escenario: Escenario


class CompareRequest(_ModeloComun):
    escenarios: list[Escenario] = Field(min_length=2, max_length=8)
    comparacion: ComparacionCfg = Field(default_factory=ComparacionCfg)

    @model_validator(mode="after")
    def _ids_unicos(self) -> "CompareRequest":
        ids = [e.id for e in self.escenarios]
        if len(ids) != len(set(ids)):
            raise ValueError("ids de escenario repetidos")
        return self
