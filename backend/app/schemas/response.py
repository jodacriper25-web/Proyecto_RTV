"""Contrato de salida de la API (respuestas)."""
from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field

VERSION_API = "1.0"


class Estimado(BaseModel):
    """Estimación sobre R réplicas independientes."""

    media: float
    ic: tuple[float, float] = Field(description="Intervalo de confianza t-Student para la media")
    desv: float = Field(description="Desviación estándar muestral entre réplicas")
    min: float
    max: float


class MetricasGlobales(BaseModel):
    llegadas: Estimado
    atendidos: Estimado
    abandonos: Estimado
    abandonos_reneging: Estimado
    abandonos_balking: Estimado
    tasa_abandono: Estimado = Field(description="abandonos / llegadas (0..1)")
    espera_promedio_min: Estimado = Field(description="Suma de esperas en cola de los vehículos atendidos")
    espera_maxima_min: Estimado
    tiempo_sistema_promedio_min: Estimado = Field(description="Salida - llegada de los vehículos atendidos")
    bloqueo_promedio_min: Estimado = Field(description="Tiempo medio que un vehículo atendido pasó bloqueado")
    cola_promedio: Estimado = Field(description="Vehículos en cola (todas las estaciones), promedio ponderado en el tiempo")
    cola_maxima: Estimado
    tiempo_total_sim_min: Estimado = Field(description="max(cierre de admisión, salida del último vehículo)")


class ServidorRes(BaseModel):
    id: str
    utilizacion: Estimado = Field(description="Fracción del tiempo atendiendo")
    fraccion_bloqueo: Estimado = Field(description="Fracción del tiempo ocupado pero bloqueado")


class EstacionRes(BaseModel):
    id: str
    nombre: str
    servidores_n: int
    buffer: Optional[int]
    atendidos: Estimado
    espera_promedio_min: Estimado
    espera_maxima_min: Estimado
    cola_promedio: Estimado
    cola_maxima: Estimado
    utilizacion: Estimado
    fraccion_bloqueo: Estimado
    carga_teorica: float = Field(description="rho = lambda_media * E[S] / c (indicador de estabilidad)")
    servidores: list[ServidorRes]


class SerieCola(BaseModel):
    t_min: list[float]
    total: list[float]
    por_estacion: dict[str, list[float]]


class Histograma(BaseModel):
    bordes: list[float]
    frecuencias: list[int]


class Series(BaseModel):
    cola_vs_tiempo: SerieCola = Field(description="Promedio entre réplicas de la cola en cada instante")
    histograma_espera: Histograma = Field(description="Espera total de los vehículos atendidos, todas las réplicas")


class Precision(BaseModel):
    metrica: str
    semiamplitud_relativa: float
    objetivo: float
    replicas_recomendadas: int


class EscenarioRes(BaseModel):
    id: str
    nombre: str
    descripcion: Optional[str] = None
    servidores_totales: int
    metricas: MetricasGlobales
    por_estacion: list[EstacionRes]
    series: Series
    precision: Precision


class Diferencia(BaseModel):
    metrica: str
    a: str
    b: str
    media_a: float
    media_b: float
    dif_media: float = Field(description="media(a) - media(b), pareada por réplica (CRN)")
    ic: tuple[float, float]
    significativa: bool
    cambio_pct: Optional[float] = Field(description="(a - b) / b * 100; null si b = 0")


class RankingItem(BaseModel):
    id: str
    nombre: str
    puntaje: float = Field(description="0 = mejor en todo, 1 = peor en todo")
    servidores_totales: int


class CuelloBotella(BaseModel):
    estacion: str
    utilizacion: float


class ComparacionRes(BaseModel):
    referencia: str = Field(description="Escenario base contra el que se miden las mejoras")
    ranking: list[RankingItem]
    mejor: str
    empate_resuelto_por_recursos: bool
    diferencias: list[Diferencia]
    cuello_botella: dict[str, CuelloBotella]
    justificacion: str


class Meta(BaseModel):
    version_api: str = VERSION_API
    semilla: int
    replicas: int
    confianza: float
    horizonte_min: float
    duracion_calculo_ms: float


class SimulateResponse(BaseModel):
    escenario: EscenarioRes
    meta: Meta


class CompareResponse(BaseModel):
    escenarios: list[EscenarioRes]
    comparacion: ComparacionRes
    meta: Meta
