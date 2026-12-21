"""Endpoints v1. Son síncronos (`def`): FastAPI los ejecuta en un hilo aparte, sin bloquear el servidor."""
from __future__ import annotations

import time

from fastapi import APIRouter

from ...analysis.compare import comparar
from ...presets import cargar_default
from ...schemas.request import CompareRequest, SimulateRequest
from ...schemas.response import VERSION_API, CompareResponse, Meta, SimulateResponse
from ...sim.runner import ejecutar_escenario

router = APIRouter(prefix="/api/v1", tags=["simulación"])


def _meta(req, inicio: float) -> Meta:
    s = req.simulacion
    return Meta(
        semilla=s.semilla,
        replicas=s.replicas,
        confianza=s.confianza,
        horizonte_min=s.horizonte_min,
        duracion_calculo_ms=round((time.perf_counter() - inicio) * 1000, 1),
    )


@router.get("/health")
def health() -> dict:
    return {"estado": "ok", "version_api": VERSION_API}


@router.get("/defaults", response_model=CompareRequest)
def defaults() -> CompareRequest:
    """Configuración inicial editable desde la app (parámetros supuestos y 4 escenarios)."""
    return cargar_default()


@router.post("/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest) -> SimulateResponse:
    inicio = time.perf_counter()
    corrida = ejecutar_escenario(req, req.escenario)
    return SimulateResponse(escenario=corrida.resultado, meta=_meta(req, inicio))


@router.post("/compare", response_model=CompareResponse)
def compare(req: CompareRequest) -> CompareResponse:
    inicio = time.perf_counter()
    corridas = [ejecutar_escenario(req, esc) for esc in req.escenarios]
    comp = comparar(corridas, req.comparacion.pesos, req.simulacion.confianza)
    return CompareResponse(
        escenarios=[c.resultado for c in corridas],
        comparacion=comp,
        meta=_meta(req, inicio),
    )
