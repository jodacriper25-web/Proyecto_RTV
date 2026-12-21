"""Verificación de los generadores: las medias muestrales coinciden con las teóricas."""
import numpy as np
import pytest
from pydantic import TypeAdapter, ValidationError

from app.schemas.distributions import Distribucion
from app.schemas.request import Tramo
from app.sim.arrivals import generar_llegadas, tasa_media
from app.sim.distributions import crear_muestreador, flujo, media_servicio

DIST = TypeAdapter(Distribucion)
N = 40_000

CASOS = [
    {"dist": "exponencial", "media": 5},
    {"dist": "triangular", "min": 1.5, "moda": 2.5, "max": 5},
    {"dist": "lognormal", "media": 6, "desv": 1.5},
    {"dist": "erlang", "k": 3, "media": 4},
    {"dist": "uniforme", "min": 2, "max": 8},
    {"dist": "normal_trunc", "media": 3, "desv": 2, "min": 0},
    {"dist": "determinista", "valor": 4.2},
]


@pytest.mark.parametrize("spec", CASOS, ids=[c["dist"] for c in CASOS])
def test_media_muestral(spec):
    d = DIST.validate_python(spec)
    f = crear_muestreador(d, flujo(1, 0, "test"))
    x = np.array([f(False) for _ in range(N)])
    assert (x >= 0).all()
    assert x.mean() == pytest.approx(d.media_teorica(), rel=0.02)


def test_lognormal_desviacion():
    d = DIST.validate_python({"dist": "lognormal", "media": 6, "desv": 1.5})
    f = crear_muestreador(d, flujo(2, 0, "test"))
    x = np.array([f(False) for _ in range(N)])
    assert x.std(ddof=1) == pytest.approx(1.5, rel=0.04)


def test_por_combustible():
    d = DIST.validate_python({
        "dist": "por_combustible",
        "gasolina": {"dist": "determinista", "valor": 4},
        "diesel": {"dist": "determinista", "valor": 7},
    })
    f = crear_muestreador(d, flujo(1, 0, "t"))
    assert f(False) == 4 and f(True) == 7
    assert media_servicio(d, 0.3) == pytest.approx(0.7 * 4 + 0.3 * 7)


@pytest.mark.parametrize("spec", [
    {"dist": "triangular", "min": 5, "moda": 2, "max": 6},
    {"dist": "uniforme", "min": 3, "max": 3},
    {"dist": "exponencial", "media": 0},
    {"dist": "gamma", "media": 1},
])
def test_parametros_invalidos(spec):
    with pytest.raises(ValidationError):
        DIST.validate_python(spec)


def test_flujos_independientes_y_reproducibles():
    a1 = flujo(7, 0, "llegadas").random(5)
    a2 = flujo(7, 0, "llegadas").random(5)
    b = flujo(7, 0, "servicio:caja").random(5)
    c = flujo(7, 1, "llegadas").random(5)
    assert np.array_equal(a1, a2)
    assert not np.array_equal(a1, b)
    assert not np.array_equal(a1, c)


def test_nhpp_numero_esperado_de_llegadas():
    """E[N(T)] = integral de lambda(t) dt  (aquí 2h*14 + 3h*10 + 2h*8 + 2h*10 = 94)."""
    tramos = [Tramo(desde_min=0, hasta_min=120, lambda_h=14), Tramo(desde_min=120, hasta_min=300, lambda_h=10),
              Tramo(desde_min=300, hasta_min=420, lambda_h=8), Tramo(desde_min=420, hasta_min=540, lambda_h=10)]
    esperado = tasa_media(tramos, 540) * 540
    assert esperado == pytest.approx(94)
    conteos = [len(generar_llegadas(tramos, 540, flujo(3, r, "llegadas"))) for r in range(600)]
    assert np.mean(conteos) == pytest.approx(esperado, rel=0.02)
    # Varianza de Poisson = media
    assert np.var(conteos, ddof=1) == pytest.approx(esperado, rel=0.15)


def test_nhpp_respeta_tramos():
    tramos = [Tramo(desde_min=0, hasta_min=60, lambda_h=30), Tramo(desde_min=120, hasta_min=180, lambda_h=30)]
    t = np.array(generar_llegadas(tramos, 180, flujo(4, 0, "llegadas")))
    assert len(t) > 0
    assert not ((t >= 60) & (t < 120)).any()
