import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import { color } from '../../theme';
import type { Estimado } from '../../types/contract';
import { ticksLimpios } from '../../utils/format';
import { FUENTE, Lectura, rutaBarraH, tx, useAncho } from './comun';

export type ItemBarra = { id: string; etiqueta: string; color: string; valor: Estimado; destacado?: boolean };

const ALTO_FILA = 40;
const GROSOR = 16;
const ETIQUETA = 104;
const ESPACIO_VALOR = 64;

/**
 * Barras horizontales (una por escenario) con el intervalo de confianza como bigote.
 * Valor en la punta; tocar una fila muestra media, IC y rango entre réplicas.
 */
export function BarrasComparativas({
  items, formato, formatoEje, tituloEje, nivel,
}: {
  items: ItemBarra[];
  /** Valor completo (punta de la barra y lectura). */
  formato: (v: number) => string;
  /** Tick del eje, compacto y sin unidad. */
  formatoEje: (v: number) => string;
  /** Nombre del eje con su unidad. */
  tituloEje: string;
  nivel: string;
}) {
  const [ancho, onLayout] = useAncho();
  const [sel, setSel] = useState<string | null>(null);
  const plot = Math.max(80, ancho - ETIQUETA - ESPACIO_VALOR);
  const maxDato = Math.max(...items.map((i) => Math.max(i.valor.media, i.valor.ic[1])), 0);
  const ticks = ticksLimpios(maxDato);
  const escala = (v: number) => (Math.max(0, v) / ticks[ticks.length - 1]) * plot;
  const elegido = items.find((i) => i.id === sel);

  return (
    <View onLayout={onLayout}>
      {items.map((it) => {
        const w = escala(it.valor.media);
        const y = (ALTO_FILA - GROSOR) / 2;
        const lo = escala(it.valor.ic[0]);
        const hi = escala(it.valor.ic[1]);
        const xValor = Math.max(w, hi) + 6;
        return (
          <Pressable key={it.id} onPress={() => setSel(sel === it.id ? null : it.id)} accessibilityRole="button"
            accessibilityLabel={`${it.etiqueta}: ${formato(it.valor.media)}`}
            style={{ flexDirection: 'row', alignItems: 'center', height: ALTO_FILA, opacity: sel && sel !== it.id ? 0.55 : 1 }}>
            <Text numberOfLines={2} style={[tx.fila, { width: ETIQUETA, paddingRight: 6, fontWeight: it.destacado ? '700' : '400' }]}>
              {it.destacado ? '★ ' : ''}{it.etiqueta}
            </Text>
            <Svg width={plot + ESPACIO_VALOR} height={ALTO_FILA}>
              {ticks.map((t) => (
                <Line key={t} x1={escala(t)} x2={escala(t)} y1={0} y2={ALTO_FILA} stroke={t === 0 ? color.eje : color.rejilla} strokeWidth={1} />
              ))}
              <Path d={rutaBarraH(0, y, w, GROSOR)} fill={it.color} />
              {hi - lo > 1 ? (
                <>
                  <Line x1={lo} x2={hi} y1={ALTO_FILA / 2} y2={ALTO_FILA / 2} stroke={color.tinta} strokeWidth={1.5} />
                  <Line x1={lo} x2={lo} y1={ALTO_FILA / 2 - 4} y2={ALTO_FILA / 2 + 4} stroke={color.tinta} strokeWidth={1.5} />
                  <Line x1={hi} x2={hi} y1={ALTO_FILA / 2 - 4} y2={ALTO_FILA / 2 + 4} stroke={color.tinta} strokeWidth={1.5} />
                </>
              ) : null}
              <SvgText fontFamily={FUENTE} x={xValor} y={ALTO_FILA / 2 + 4} fontSize={12} fontWeight="600" fill={color.tinta}>
                {formato(it.valor.media)}
              </SvgText>
            </Svg>
          </Pressable>
        );
      })}
      {/* eje x */}
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: ETIQUETA }} />
        <Svg width={plot + ESPACIO_VALOR} height={18}>
          {ticks.map((t, i) => (
            <SvgText fontFamily={FUENTE} key={t} x={escala(t)} y={13} fontSize={11} fill={color.tinta2}
              textAnchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}>
              {formatoEje(t)}
            </SvgText>
          ))}
        </Svg>
      </View>
      <Text style={[tx.eje, { textAlign: 'center', marginLeft: ETIQUETA, marginRight: ESPACIO_VALOR }]}>{tituloEje}</Text>
      <Lectura>
        {elegido ? (
          <Text style={tx.fila}>
            <Text style={{ fontWeight: '700' }}>{elegido.etiqueta}</Text>: media {formato(elegido.valor.media)} · IC {nivel} [
            {formato(elegido.valor.ic[0])}; {formato(elegido.valor.ic[1])}] · réplicas: {formato(elegido.valor.min)}–{formato(elegido.valor.max)}
          </Text>
        ) : (
          <Text style={tx.ayuda}>Bigote = intervalo de confianza {nivel}. Toca una barra para ver el detalle.</Text>
        )}
      </Lectura>
    </View>
  );
}
