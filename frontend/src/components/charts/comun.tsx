import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { color, esp } from '../../theme';

/** Fuente del texto SVG: la sans del sistema (en web, sin esto, el SVG usa serif). */
export const FUENTE = Platform.select({ web: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', default: undefined });

/** Ancho disponible medido con onLayout (las gráficas se dibujan a ese ancho exacto). */
export function useAncho(inicial = 320): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(inicial);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** Barra horizontal: extremo de datos redondeado 4px, extremo de la base recto. */
export function rutaBarraH(x0: number, y: number, ancho: number, alto: number, r = 4): string {
  const w = Math.max(0, ancho);
  const rr = Math.min(r, w, alto / 2);
  return `M${x0},${y} H${x0 + w - rr} Q${x0 + w},${y} ${x0 + w},${y + rr} V${y + alto - rr} Q${x0 + w},${y + alto} ${x0 + w - rr},${y + alto} H${x0} Z`;
}

/** Columna vertical: tapa superior redondeada 4px, base recta. */
export function rutaColumna(x: number, yBase: number, ancho: number, alto: number, r = 4): string {
  const h = Math.max(0, alto);
  const rr = Math.min(r, h, ancho / 2);
  return `M${x},${yBase} V${yBase - h + rr} Q${x},${yBase - h} ${x + rr},${yBase - h} H${x + ancho - rr} Q${x + ancho},${yBase - h} ${x + ancho},${yBase - h + rr} V${yBase} Z`;
}

export function Leyenda({ items }: { items: { color: string; texto: string; forma?: 'cuadro' | 'linea' | 'discontinua' }[] }) {
  return (
    <View style={st.leyenda} accessibilityRole="text">
      {items.map((it) => (
        <View key={it.texto} style={st.item}>
          <View style={it.forma === 'linea' ? [st.linea, { backgroundColor: it.color }] : it.forma === 'discontinua' ? [st.discontinua, { borderColor: it.color }] : [st.cuadro, { backgroundColor: it.color }]} />
          <Text style={st.txt}>{it.texto}</Text>
        </View>
      ))}
    </View>
  );
}

/** Lectura del elemento tocado (alternativa táctil al "hover"). */
export function Lectura({ children }: { children: ReactNode }) {
  return <View style={st.lectura}>{children}</View>;
}

export const tx = StyleSheet.create({
  eje: { fontSize: 11, color: color.tinta2 },
  valor: { fontSize: 12, color: color.tinta, fontWeight: '600' },
  fila: { fontSize: 13, color: color.tinta },
  ayuda: { fontSize: 12, color: color.tinta2, marginTop: esp.xs },
});

const st = StyleSheet.create({
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.m, marginBottom: esp.s },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cuadro: { width: 12, height: 12, borderRadius: 3 },
  linea: { width: 16, height: 3, borderRadius: 2 },
  discontinua: { width: 16, height: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  txt: { fontSize: 12, color: color.tinta },
  lectura: {
    backgroundColor: color.plano, borderRadius: 8, padding: esp.s, marginTop: esp.s, minHeight: 36, justifyContent: 'center',
  },
});
