import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { color } from '../../theme';
import { hora, num, ticksLimpios } from '../../utils/format';
import { FUENTE, Lectura, Leyenda, tx, useAncho } from './comun';

export type SerieLinea = { id: string; etiqueta: string; color: string; t: number[]; y: number[] };

const ALTO = 210;
const M = { izq: 34, der: 10, arr: 10, aba: 24 };

/** Cola promedio en el tiempo (una línea por escenario). Arrastra el dedo para leer los valores. */
export function LineaCola({ series, apertura, unidad = 'veh' }: { series: SerieLinea[]; apertura: string; unidad?: string }) {
  const [ancho, onLayout] = useAncho();
  const [idx, setIdx] = useState<number | null>(null);
  const plotW = Math.max(100, ancho - M.izq - M.der);
  const plotH = ALTO - M.arr - M.aba;

  const tMax = Math.max(...series.map((s) => s.t[s.t.length - 1] ?? 0), 1);
  const yMax = Math.max(...series.flatMap((s) => s.y), 0);
  const yTicks = ticksLimpios(yMax || 1);
  const yTop = yTicks[yTicks.length - 1];
  const X = (t: number) => M.izq + (t / tMax) * plotW;
  const Y = (v: number) => M.arr + plotH - (v / yTop) * plotH;
  const pasoH = tMax > 600 ? 180 : tMax > 300 ? 120 : 60;
  const xTicks = Array.from({ length: Math.floor(tMax / pasoH) + 1 }, (_, i) => i * pasoH);

  const rutas = useMemo(
    () => series.map((s) => s.t.map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(s.y[i]).toFixed(1)}`).join(' ')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, ancho, yTop, tMax],
  );

  // La rejilla temporal es la misma en todas las series (paso fijo); se toma la más larga.
  const base = series.reduce((a, s) => (s.t.length > a.t.length ? s : a), series[0]);
  const tocar = (xPx: number) => {
    const t = ((xPx - M.izq) / plotW) * tMax;
    let mejor = 0;
    base.t.forEach((ti, i) => { if (Math.abs(ti - t) < Math.abs(base.t[mejor] - t)) mejor = i; });
    setIdx(mejor);
  };
  const tSel = idx !== null ? base.t[idx] : null;

  return (
    <View onLayout={onLayout}>
      <Leyenda items={series.map((s) => ({ color: s.color, texto: s.etiqueta, forma: 'linea' as const }))} />
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => tocar(e.nativeEvent.locationX)}
        onResponderMove={(e) => tocar(e.nativeEvent.locationX)}
        accessibilityLabel="Gráfica de cola en el tiempo. Arrastra para leer valores."
      >
        <Svg width={ancho} height={ALTO}>
          {yTicks.map((v) => (
            <G key={v}>
              <Line x1={M.izq} x2={M.izq + plotW} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? color.eje : color.rejilla} strokeWidth={1} />
              <SvgText fontFamily={FUENTE} x={M.izq - 6} y={Y(v) + 4} fontSize={11} fill={color.tinta2} textAnchor="end">{num(v, v % 1 ? 1 : 0)}</SvgText>
            </G>
          ))}
          {xTicks.map((t, i) => (
            <SvgText fontFamily={FUENTE} key={t} x={X(t)} y={ALTO - 6} fontSize={11} fill={color.tinta2}
              textAnchor={i === 0 ? 'start' : 'middle'}>{hora(apertura, t)}</SvgText>
          ))}
          {rutas.map((d, i) => (
            <Path key={series[i].id} d={d} stroke={series[i].color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {tSel !== null ? (
            <G>
              <Line x1={X(tSel)} x2={X(tSel)} y1={M.arr} y2={M.arr + plotH} stroke={color.tinta2} strokeWidth={1} />
              {series.map((s) => (idx! < s.y.length ? (
                <Circle key={s.id} cx={X(tSel)} cy={Y(s.y[idx!])} r={5} fill={s.color} stroke={color.superficie} strokeWidth={2} />
              ) : null))}
            </G>
          ) : null}
        </Svg>
      </View>
      <Lectura>
        {tSel !== null ? (
          <View style={{ gap: 2 }}>
            <Text style={[tx.fila, { fontWeight: '700' }]}>{hora(apertura, tSel)}</Text>
            {series.map((s) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 12, height: 3, borderRadius: 2, backgroundColor: s.color }} />
                <Text style={tx.fila}>{s.etiqueta}: {idx! < s.y.length ? `${num(s.y[idx!], 2)} ${unidad}` : '—'}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={tx.ayuda}>Promedio entre réplicas de los vehículos en cola. Arrastra el dedo sobre la gráfica para leer cada instante.</Text>
        )}
      </Lectura>
    </View>
  );
}
