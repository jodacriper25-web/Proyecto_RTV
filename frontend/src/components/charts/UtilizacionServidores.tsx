import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { color } from '../../theme';
import type { EstacionRes } from '../../types/contract';
import { pct } from '../../utils/format';
import { FUENTE, Lectura, Leyenda, rutaBarraH, tx, useAncho } from './comun';

const ALTO_FILA = 34;
const GROSOR = 16;
const ETIQUETA = 80;
const ESPACIO_VALOR = 52;
const GAP = 2;
export const UMBRAL_SATURACION = 0.85;

/**
 * Utilización de CADA servidor de un escenario: tramo "atendiendo" (color del escenario) +
 * tramo "bloqueado" (gris), separados por un hueco de 2px. Línea de referencia en 85 %.
 */
export function UtilizacionServidores({ estaciones, colorSerie, nivel }: { estaciones: EstacionRes[]; colorSerie: string; nivel: string }) {
  const [ancho, onLayout] = useAncho();
  const [sel, setSel] = useState<string | null>(null);
  const plot = Math.max(80, ancho - ETIQUETA - ESPACIO_VALOR);
  const x = (v: number) => Math.min(1, Math.max(0, v)) * plot;
  const servidores = estaciones.flatMap((e) => e.servidores.map((sv) => ({ ...sv, estacion: e.nombre })));
  const elegido = servidores.find((sv) => sv.id === sel);

  return (
    <View onLayout={onLayout}>
      <Leyenda items={[
        { color: colorSerie, texto: 'Atendiendo' },
        { color: color.bloqueo, texto: 'Bloqueado (esperando sitio en la siguiente estación)' },
        { color: color.tinta2, texto: 'Umbral de saturación 85 %', forma: 'discontinua' },
      ]} />
      {estaciones.map((e) => (
        <View key={e.id}>
          <Text style={[tx.eje, { marginTop: 6 }]}>{e.nombre} · {e.servidores_n} servidor{e.servidores_n > 1 ? 'es' : ''}</Text>
          {e.servidores.map((sv, k) => {
            const u = sv.utilizacion.media;
            const b = sv.fraccion_bloqueo.media;
            const y = (ALTO_FILA - GROSOR) / 2;
            const wU = x(u);
            const wB = b > 0.0005 ? Math.max(0, x(u + b) - wU - GAP) : 0;
            return (
              <Pressable key={sv.id} onPress={() => setSel(sel === sv.id ? null : sv.id)} accessibilityRole="button"
                accessibilityLabel={`${e.nombre} servidor ${k + 1}: atendiendo ${pct(u)}, bloqueado ${pct(b)}`}
                style={{ flexDirection: 'row', alignItems: 'center', height: ALTO_FILA, opacity: sel && sel !== sv.id ? 0.55 : 1 }}>
                <Text style={[tx.fila, { width: ETIQUETA }]}>Servidor {k + 1}</Text>
                <Svg width={plot + ESPACIO_VALOR} height={ALTO_FILA}>
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                    <Line key={t} x1={x(t)} x2={x(t)} y1={0} y2={ALTO_FILA} stroke={t === 0 ? color.eje : color.rejilla} strokeWidth={1} />
                  ))}
                  {wB > 0 ? (
                    <>
                      <Rect x={wU} y={y} width={GAP} height={GROSOR} fill={color.superficie} />
                      <Path d={rutaBarraH(wU + GAP, y, wB, GROSOR)} fill={color.bloqueo} />
                    </>
                  ) : null}
                  <Path d={wB > 0 ? `M0,${y} H${wU} V${y + GROSOR} H0 Z` : rutaBarraH(0, y, wU, GROSOR)} fill={colorSerie} />
                  <Line x1={x(UMBRAL_SATURACION)} x2={x(UMBRAL_SATURACION)} y1={0} y2={ALTO_FILA} stroke={color.tinta2} strokeWidth={1.5} strokeDasharray="6,4" />
                  <SvgText fontFamily={FUENTE} x={Math.max(wU + wB + (wB > 0 ? GAP : 0), 0) + 6} y={ALTO_FILA / 2 + 4} fontSize={12} fontWeight="600" fill={color.tinta}>
                    {pct(u, 0)}
                  </SvgText>
                </Svg>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: ETIQUETA }} />
        <Svg width={plot + ESPACIO_VALOR} height={18}>
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => (
            <SvgText fontFamily={FUENTE} key={t} x={x(t)} y={12} fontSize={11} fill={color.tinta2} textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}>
              {`${t * 100}%`}
            </SvgText>
          ))}
        </Svg>
      </View>
      <Lectura>
        {elegido ? (
          <Text style={tx.fila}>
            <Text style={{ fontWeight: '700' }}>{elegido.estacion} · {elegido.id}</Text>: atendiendo {pct(elegido.utilizacion.media)} (IC {nivel} {pct(elegido.utilizacion.ic[0])}–{pct(elegido.utilizacion.ic[1])}) · bloqueado {pct(elegido.fraccion_bloqueo.media)}
          </Text>
        ) : (
          <Text style={tx.ayuda}>Toca un servidor para ver su intervalo de confianza.</Text>
        )}
      </Lectura>
    </View>
  );
}
