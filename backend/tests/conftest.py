import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.presets import cargar_default  # noqa: E402
from app.schemas.request import CompareRequest, SimulateRequest  # noqa: E402


@pytest.fixture
def default_req() -> CompareRequest:
    return cargar_default()


def simulate_req(base: CompareRequest, escenario_idx: int = 0, **sim) -> SimulateRequest:
    datos = base.model_dump(exclude={"escenarios", "comparacion"})
    datos["simulacion"].update(sim)
    datos["escenario"] = base.escenarios[escenario_idx].model_dump()
    return SimulateRequest.model_validate(datos)
