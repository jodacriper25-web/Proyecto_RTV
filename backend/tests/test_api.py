"""Pruebas del contrato HTTP."""
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


@pytest.fixture(scope="module")
def defaults():
    r = client.get("/api/v1/defaults")
    assert r.status_code == 200
    return r.json()


def test_health():
    r = client.get("/api/v1/health")
    assert r.status_code == 200 and r.json()["estado"] == "ok"


def test_defaults_tiene_cuatro_escenarios(defaults):
    assert [e["id"] for e in defaults["escenarios"]] == ["A", "B", "C", "D"]
    assert len(defaults["escenarios"][0]["estaciones"]) == 4
    assert defaults["simulacion"]["replicas"] == 80


def test_cors_para_la_app_movil():
    r = client.options("/api/v1/compare", headers={
        "Origin": "http://192.168.1.20:8081", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    })
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] in ("*", "http://192.168.1.20:8081")


def _compare_body(defaults, replicas=8, semilla=None):
    body = dict(defaults)
    body["simulacion"] = {**defaults["simulacion"], "replicas": replicas}
    if semilla is not None:
        body["simulacion"]["semilla"] = semilla
    return body


def test_reproducible_por_semilla_via_api(defaults):
    """Misma semilla => respuesta idéntica (salvo el tiempo de cálculo); otra semilla => resultados distintos."""
    r1 = client.post("/api/v1/compare", json=_compare_body(defaults)).json()
    r2 = client.post("/api/v1/compare", json=_compare_body(defaults)).json()
    r3 = client.post("/api/v1/compare", json=_compare_body(defaults, semilla=999)).json()
    for r in (r1, r2, r3):
        r["meta"].pop("duracion_calculo_ms")
    assert r1 == r2
    assert r1["escenarios"][0]["metricas"] != r3["escenarios"][0]["metricas"]


def test_conservacion_de_entidades_via_api(defaults):
    """En cada réplica llegadas = atendidos + abandonos  =>  también se cumple con las medias, mín y máx."""
    r = client.post("/api/v1/compare", json=_compare_body(defaults, replicas=12)).json()
    for esc in r["escenarios"]:
        m = esc["metricas"]
        assert m["llegadas"]["media"] == pytest.approx(m["atendidos"]["media"] + m["abandonos"]["media"])
        assert m["abandonos"]["media"] == pytest.approx(
            m["abandonos_reneging"]["media"] + m["abandonos_balking"]["media"])
        # Todas las estaciones atienden a los mismos vehículos (no se pierden en el camino)
        for est in esc["por_estacion"][1:]:
            assert est["atendidos"]["media"] == pytest.approx(m["atendidos"]["media"])


def test_simulate(defaults):
    body = {k: v for k, v in defaults.items() if k not in ("escenarios", "comparacion")}
    body["simulacion"]["replicas"] = 5
    body["escenario"] = defaults["escenarios"][0]
    r = client.post("/api/v1/simulate", json=body)
    assert r.status_code == 200, r.text
    esc = r.json()["escenario"]
    metricas_obligatorias = [
        "atendidos", "abandonos", "espera_promedio_min", "espera_maxima_min", "tiempo_sistema_promedio_min",
        "cola_promedio", "cola_maxima", "tiempo_total_sim_min",
    ]
    for m in metricas_obligatorias:
        est = esc["metricas"][m]
        assert est["ic"][0] <= est["media"] <= est["ic"][1]
    # Utilización de CADA servidor
    visual = next(e for e in esc["por_estacion"] if e["id"] == "visual")
    assert [s["id"] for s in visual["servidores"]] == ["visual-1", "visual-2"]
    serie = esc["series"]["cola_vs_tiempo"]
    assert len(serie["t_min"]) == len(serie["total"]) == len(serie["por_estacion"]["caja"])
    hist = esc["series"]["histograma_espera"]
    assert len(hist["bordes"]) == len(hist["frecuencias"]) + 1


def test_compare(defaults):
    body = dict(defaults)
    body["simulacion"] = {**defaults["simulacion"], "replicas": 10}
    r = client.post("/api/v1/compare", json=body)
    assert r.status_code == 200, r.text
    comp = r.json()["comparacion"]
    assert comp["mejor"] in {"A", "B", "C", "D"}
    assert comp["ranking"][0]["id"] == comp["mejor"]
    assert "mejor desempeño" in comp["justificacion"]
    assert set(comp["cuello_botella"]) == {"A", "B", "C", "D"}


def test_validacion_422(defaults):
    body = dict(defaults)
    body["escenarios"] = [defaults["escenarios"][0]]  # se requieren >= 2 escenarios
    assert client.post("/api/v1/compare", json=body).status_code == 422

    body = dict(defaults)
    esc = {**defaults["escenarios"][0]}
    esc["estaciones"] = [dict(e) for e in esc["estaciones"]]
    esc["estaciones"][0]["servicio"] = {"dist": "triangular", "min": 5, "moda": 1, "max": 6}
    body["escenarios"] = [esc, defaults["escenarios"][1]]
    assert client.post("/api/v1/compare", json=body).status_code == 422
