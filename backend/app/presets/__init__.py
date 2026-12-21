"""Carga del escenario por defecto.

El JSON usa una forma compacta (`"estaciones": "@base"` + `"cambios"`) para no repetir las
estaciones; aquí se expande a un `CompareRequest` completo y validado.
"""
from __future__ import annotations

import copy
import json
from functools import lru_cache
from pathlib import Path

from ..schemas.request import CompareRequest

_RUTA = Path(__file__).with_name("escenarios_default.json")


@lru_cache(maxsize=1)
def _crudo() -> dict:
    return json.loads(_RUTA.read_text(encoding="utf-8"))


def cargar_default() -> CompareRequest:
    datos = copy.deepcopy(_crudo())
    base = datos.pop("estaciones_base")
    escenarios = []
    for esc in datos["escenarios"]:
        estaciones = copy.deepcopy(base)
        for est in estaciones:
            if est["id"] in esc.get("cambios", {}):
                est["servidores"] = esc["cambios"][est["id"]]
        escenarios.append({k: v for k, v in esc.items() if k != "cambios"} | {"estaciones": estaciones})
    datos["escenarios"] = escenarios
    limpio = {k: v for k, v in datos.items() if not k.startswith("_")}
    return CompareRequest.model_validate(limpio)
