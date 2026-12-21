"""VALIDACIÓN del motor contra resultados analíticos.

Caso particular con solución exacta: llegadas Poisson, servicios exponenciales, colas ilimitadas y
sin abandono. Por el teorema de Jackson cada estación de la línea en serie es una cola M/M/c
independiente con la misma tasa lambda (Erlang C).

Criterio: el valor teórico debe caer dentro del IC al 99 % de la simulación (prueba de hipótesis
H0: E[sim] = teoría, alfa = 0.01), con R = 100 jornadas de 24 h.

* Utilización: se mide como tiempo ocupado / (c * T) con T = período de admisión. Su esperanza es
  exactamente rho, porque todo vehículo llegado en [0, T) termina su servicio (en la app se reporta
  sobre T_fin, que incluye el vaciado posterior al cierre).
* Espera en cola: el sistema arranca vacío (sesgo inicial; tiempo de relajación de M/M/1 con
  rho = 0.6 ~ 120 min), así que se descartan los vehículos que entran en los primeros 300 min.
"""
import numpy as np
import pytest

from app.analysis.stats import estimar
from app.analysis.teoria import mmc
from app.schemas.request import SimulateRequest
from app.sim.model import simular_replica

LAMBDA_H = 6.0  # veh/h -> 0.1 veh/min
ESTACIONES = [  # (id, c, media de servicio en min)
    ("e1", 1, 6.0),   # rho = 0.60
    ("e2", 2, 12.0),  # rho = 0.60
    ("e3", 1, 4.0),   # rho = 0.40
]
REPLICAS = 100
CALENTAMIENTO_MIN = 300.0
CONFIANZA = 0.99


@pytest.fixture(scope="module")
def corridas():
    req = SimulateRequest.model_validate({
        "simulacion": {"apertura": "00:00", "cierre_admision": "23:59", "replicas": REPLICAS, "semilla": 2026},
        "llegadas": {"tipo": "poisson", "lambda_h": LAMBDA_H},
        "abandono": {"activo": False},
        "escenario": {
            "id": "jackson", "nombre": "Red de Jackson",
            "estaciones": [
                {"id": i, "servidores": c, "buffer": None, "servicio": {"dist": "exponencial", "media": m}}
                for i, c, m in ESTACIONES
            ],
        },
    })
    return [simular_replica(req, req.escenario, r) for r in range(REPLICAS)]


def _dentro(valor: float, est) -> bool:
    return est.ic[0] <= valor <= est.ic[1]


@pytest.mark.parametrize("j", range(len(ESTACIONES)))
def test_utilizacion_vs_teoria(corridas, j):
    _, c, m = ESTACIONES[j]
    rho = mmc(LAMBDA_H / 60, m, c)["rho"]
    est = estimar([sum(r.estaciones[j].ocupado) / (c * r.horizonte) for r in corridas], CONFIANZA)
    assert _dentro(rho, est), f"rho teórico {rho:.3f} fuera de IC {est.ic}"
    assert est.media == pytest.approx(rho, abs=0.02)


@pytest.mark.parametrize("j", range(len(ESTACIONES)))
def test_espera_en_cola_vs_erlang_c(corridas, j):
    _, c, m = ESTACIONES[j]
    wq = mmc(LAMBDA_H / 60, m, c)["Wq"]

    def wq_estable(e) -> float:
        return float(np.mean([w for w, t in zip(e.esperas, e.entradas) if t >= CALENTAMIENTO_MIN]))

    est = estimar([wq_estable(r.estaciones[j]) for r in corridas], CONFIANZA)
    assert _dentro(wq, est), f"Wq teórico {wq:.2f} fuera de IC {est.ic}"
    assert est.media == pytest.approx(wq, rel=0.15)


@pytest.mark.parametrize("j", range(len(ESTACIONES)))
def test_ley_de_little_por_estacion(corridas, j):
    """L_q = lambda_ef * W_q se cumple EXACTAMENTE en cada trayectoria (todos los vehículos terminan)."""
    for r in corridas[:20]:
        e = r.estaciones[j]
        lq = e.cola.promedio(r.t_fin)
        lam_ef = len(e.esperas) / r.t_fin
        assert lq == pytest.approx(lam_ef * np.mean(e.esperas), rel=1e-9)
