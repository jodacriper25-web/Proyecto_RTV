import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import { color } from '../../theme';
import { num, pct, ticksLimpios } from '../../utils/format';
import { FUENTE, Lectura, rutaColumna, tx, useAncho } from './comun';

const ALTO = 180;
const M = { izq: 38, der: 8, arr: 8, aba: 22 };
const GAP = 2;

/** Distribución de la espera (porcentaje de vehículos atendidos por intervalo). Toca una columna para leerla. */
export function Histograma({ bordes, frecuencias, colorSerie }: { bordes: number[]; frecuencias: number[]; colorSerie: string }) {
  const [ancho, onLayout] = useAncho();
  const [sel, setSel] = useState<number | null>(null);
  const total = frecuencias.reduce((a, b) => a + b, 0) || 1;
  const prop = frecuencias.map((f) => f / total);
  const plotW = Math.max(100, ancho - M.izq - M.der);
  const plotH = ALTO - M.arr - M.aba;
  const yTicks = ticksLimpios(Math.max(...prop, 0.01));
  const yTop = yTicks[yTicks.length - 1];
  const xMax = bordes[bordes.length - 1] || 1;
  const X = (v: number) => M.izq + (v / xMax) * plotW;
  const Y = (v: number) => M.arr + plotH - (v / yTop) * plotH;
  const xTicks = ticksLimpios(xMax, 5).filter((t) => t <= xMax);

  return (
    <View onLayout={onLayout}>
      <View>
        <Svg width={ancho} height={ALTO}>
          {yTicks.map((v) => (
            <G key={v}>
              <Line x1={M.izq} x2={M.izq + plotW} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? color.eje : color.rejilla} strokeWidth={1} />
              <SvgText fontFamily={FUENTE} x={M.izq - 6} y={Y(v) + 4} fontSize={11} fill={color.tinta2} textAnchor="end">{`${num(v * 100, 0)}%`}</SvgText>
            </G>
          ))}
          {prop.map((p, i) => {
            const x0 = X(bordes[i]) + GAP / 2;
            const w = Math.max(1, X(bordes[i + 1]) - X(bordes[i]) - GAP);
            return (
              <Path key={i} d={rutaColumna(x0, Y(0), w, Y(0) - Y(p))} fill={colorSerie} opacity={sel === null || sel === i ? 1 : 0.45} />
            );
          })}
          {xTicks.map((t, i) => (
            <SvgText fontFamily={FUENTE} key={t} x={X(t)} y={ALTO - 6} fontSize={11} fill={color.tinta2}
              textAnchor={i === 0 ? 'start' : 'middle'}>{num(t, 0)}</SvgText>
          ))}
        </Svg>
        {/* Zonas táctiles más anchas que las columnas */}
        <View style={{ position: 'absolute', left: M.izq, top: 0, width: plotW, height: ALTO, flexDirection: 'row' }}>
          {prop.map((p, i) => (
            <Pressable key={i} style={{ width: X(bordes[i + 1]) - X(bordes[i]), height: '100%' }}
              onPress={() => setSel(sel === i ? null : i)} accessibilityRole="button"
              accessibilityLabel={`Espera ${num(bordes[i], 0)} a ${num(bordes[i + 1], 0)} minutos: ${pct(p)}`} />
          ))}
        </View>
      </View>
      <Text style={[tx.eje, { textAlign: 'center' }]}>Espera total en cola (min)</Text>
      <Lectura>
        {sel !== null ? (
          <Text style={tx.fila}>
            Espera {num(bordes[sel], 0)}–{num(bordes[sel + 1], 0)} min: <Text style={{ fontWeight: '700' }}>{pct(prop[sel])}</Text> de los vehículos atendidos ({num(frecuencias[sel], 0)} en todas las réplicas)
          </Text>
        ) : (
          <Text style={tx.ayuda}>Toca una columna para ver su porcentaje.</Text>
        )}
      </Lectura>
    </View>
  );
}
