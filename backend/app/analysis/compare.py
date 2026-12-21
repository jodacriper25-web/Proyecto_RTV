"""Comparación automática de escenarios y justificación del mejor desempeño.

1. Puntaje compuesto: cada métrica (menor = mejor) se normaliza min-max entre escenarios a [0, 1]
   y se pondera: S = sum(w_m * z_m) / sum(w_m). Gana el S más bajo.
2. Desempate por recursos: si un escenario no difiere significativamente del mejor puntuado en
   NINGUNA métrica ponderada (IC t pareado contiene 0) y usa menos servidores, se prefiere ése.
3. Justificación: texto generado con las diferencias pareadas (CRN) frente al escenario de referencia.
"""
from __future__ import annotations

import numpy as np

from ..schemas.request import Pesos
from ..schemas.response import ComparacionRes, CuelloBotella, Diferencia, RankingItem
from ..sim.runner import CorridaEscenario
from .stats import diferencia_pareada

# clave del peso -> (métrica global, etiqueta, unidad)
METRICAS = {
    "tiempo_sistema": ("tiempo_sistema_promedio_min", "tiempo promedio en el sistema", "min"),
    "tasa_abandono": ("tasa_abandono", "tasa de abandono", "%"),
    "espera_promedio": ("espera_promedio_min", "espera promedio en cola", "min"),
    "espera_maxima": ("espera_maxima_min", "espera máxima", "min"),
    "cola_promedio": ("cola_promedio", "longitud promedio de cola", "veh"),
}
EXTRA = [("atendidos", "vehículos atendidos", "veh")]
UMBRAL_SATURACION = 0.85


def _n(valor: float, dec: int = 1, signo: bool = False) -> str:
    """Número con coma decimal (es-EC), coherente con la app."""
    return f"{valor:{'+' if signo else ''}.{dec}f}".replace(".", ",")


def _fmt(valor: float, unidad: str) -> str:
    if unidad == "%":
        return f"{_n(valor * 100)} %"
    return f"{_n(valor)} {unidad}"


def _fmt_dif(valor: float, unidad: str) -> str:
    return f"{_n(valor * 100, 1, True)} p.p." if unidad == "%" else f"{_n(valor, 2, True)} {unidad}"


def comparar(corridas: list[CorridaEscenario], pesos: Pesos, confianza: float) -> ComparacionRes:
    res = [c.resultado for c in corridas]
    n = len(corridas)
    w = {k: v for k, v in pesos.model_dump().items() if v > 0}
    wsum = sum(w.values())

    # 1. Puntaje compuesto ------------------------------------------------------------------------
    puntaje = np.zeros(n)
    for clave, peso in w.items():
        met = METRICAS[clave][0]
        m = np.array([c.por_replica[met].mean() for c in corridas])
        rango = m.max() - m.min()
        z = (m - m.min()) / rango if rango > 1e-12 else np.zeros(n)
        puntaje += peso * z
    puntaje /= wsum
    orden = [int(i) for i in np.argsort(puntaje, kind="stable")]
    top = orden[0]

    # 2. Desempate por recursos ------------------------------------------------------------------
    def sin_diferencia(i: int, j: int) -> bool:
        return not any(
            diferencia_pareada(
                corridas[i].por_replica[METRICAS[k][0]], corridas[j].por_replica[METRICAS[k][0]], confianza
            )[2]
            for k in w
        )

    candidatos = [top] + [j for j in orden[1:] if sin_diferencia(j, top)]
    mejor = min(candidatos, key=lambda i: (res[i].servidores_totales, puntaje[i]))
    empate = mejor != top

    ranking_idx = [mejor] + [i for i in orden if i != mejor]
    ranking = [
        RankingItem(id=res[i].id, nombre=res[i].nombre, puntaje=round(float(puntaje[i]), 4),
                    servidores_totales=res[i].servidores_totales)
        for i in ranking_idx
    ]

    # 3. Diferencias pareadas: mejor vs. cada uno de los demás -----------------------------------
    diferencias: list[Diferencia] = []
    for j in range(n):
        if j == mejor:
            continue
        for met, _, _ in [v for v in METRICAS.values()] + EXTRA:
            a, b = corridas[mejor].por_replica[met], corridas[j].por_replica[met]
            dm, ic, sig = diferencia_pareada(a, b, confianza)
            mb = float(b.mean())
            diferencias.append(
                Diferencia(
                    metrica=met, a=res[mejor].id, b=res[j].id, media_a=float(a.mean()), media_b=mb,
                    dif_media=dm, ic=ic, significativa=sig,
                    cambio_pct=(dm / mb * 100.0) if abs(mb) > 1e-12 else None,
                )
            )

    cuellos = {
        r.id: CuelloBotella(estacion=e.id, utilizacion=e.utilizacion.media)
        for r in res
        for e in [max(r.por_estacion, key=lambda e: e.utilizacion.media)]
    }

    referencia = 0 if mejor != 0 else (ranking_idx[1] if n > 1 else 0)
    texto = _justificar(corridas, mejor, top, referencia, puntaje, empate, diferencias, cuellos, confianza)
    return ComparacionRes(
        referencia=res[referencia].id,
        ranking=ranking,
        mejor=res[mejor].id,
        empate_resuelto_por_recursos=empate,
        diferencias=diferencias,
        cuello_botella=cuellos,
        justificacion=texto,
    )


def _justificar(corridas, mejor, top, ref, puntaje, empate, diferencias, cuellos, confianza) -> str:
    res = [c.resultado for c in corridas]
    M, Rf = res[mejor], res[ref]
    nombres_est = {e.id: e.nombre for r in res for e in r.por_estacion}
    R = len(next(iter(corridas[0].por_replica.values())))
    nivel = f"{confianza * 100:.0f} %"
    lineas = [
        f"El escenario «{M.nombre}» ({M.id}) presenta el mejor desempeño entre los {len(res)} escenarios "
        f"analizados ({R} réplicas cada uno, con números aleatorios comunes)."
    ]
    if empate:
        T = res[top]
        lineas.append(
            f"Aunque «{T.nombre}» obtuvo un puntaje compuesto algo menor ({_n(puntaje[top], 3)} frente a "
            f"{_n(puntaje[mejor], 3)}), ninguna de sus diferencias es estadísticamente significativa al {nivel} "
            f"y «{M.nombre}» usa menos servidores ({M.servidores_totales} frente a {T.servidores_totales}); "
            f"por eficiencia de recursos se prefiere «{M.nombre}»."
        )
    else:
        lineas.append(
            f"Obtiene el menor puntaje compuesto ({_n(puntaje[mejor], 3)}; 0 = mejor en todas las métricas ponderadas)."
        )

    lineas.append(f"Frente a «{Rf.nombre}» ({Rf.id}):")
    hay_sig = False
    for met, etiqueta, unidad in [v for v in METRICAS.values()] + EXTRA:
        d = next(x for x in diferencias if x.metrica == met and x.b == Rf.id)
        hay_sig |= d.significativa
        cambio = f" ({_n(d.cambio_pct, 1, True)} %)" if d.cambio_pct is not None and unidad != "%" else ""
        estado = "significativa" if d.significativa else "no significativa"
        lineas.append(
            f"• {etiqueta}: {_fmt(d.media_b, unidad)} → {_fmt(d.media_a, unidad)}{cambio}; "
            f"diferencia IC {nivel} [{_fmt_dif(d.ic[0], unidad)}; {_fmt_dif(d.ic[1], unidad)}], {estado}."
        )

    cb_ref, cb_m = cuellos[Rf.id], cuellos[M.id]
    lineas.append(
        f"Por qué: en «{Rf.nombre}» el cuello de botella es {nombres_est[cb_ref.estacion]} "
        f"(utilización {cb_ref.utilizacion * 100:.0f} %); en «{M.nombre}» la estación más cargada es "
        f"{nombres_est[cb_m.estacion]} ({cb_m.utilizacion * 100:.0f} %)."
    )

    saturadas = [e for e in M.por_estacion if e.utilizacion.media > UMBRAL_SATURACION]
    if saturadas:
        lista = ", ".join(f"{e.nombre} ({e.utilizacion.media * 100:.0f} %)" for e in saturadas)
        lineas.append(f"Atención: en el escenario elegido siguen por encima de {UMBRAL_SATURACION * 100:.0f} % de utilización: {lista}.")
    if not hay_sig:
        lineas.append(
            "Advertencia: ninguna diferencia frente a la referencia es significativa; aumente el número de "
            "réplicas o revise si los escenarios realmente difieren."
        )
    return "\n".join(lineas)
