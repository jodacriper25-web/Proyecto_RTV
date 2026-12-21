import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { color, esp, radio } from '../theme';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <View style={{ marginBottom: esp.s }}>
      <Text style={s.titulo}>{children}</Text>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Boton({
  titulo, onPress, variante = 'primario', icono, deshabilitado, cargando,
}: {
  titulo: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'peligro';
  icono?: keyof typeof Ionicons.glyphMap;
  deshabilitado?: boolean;
  cargando?: boolean;
}) {
  const prim = variante === 'primario';
  const fg = prim ? '#fff' : variante === 'peligro' ? color.error : color.acento;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!deshabilitado, busy: !!cargando }}
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        s.boton,
        prim ? { backgroundColor: color.acento } : { backgroundColor: color.superficie, borderColor: fg, borderWidth: 1 },
        (deshabilitado || cargando) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {cargando ? <ActivityIndicator color={fg} /> : icono ? <Ionicons name={icono} size={18} color={fg} /> : null}
      <Text style={[s.botonTxt, { color: fg }]}>{titulo}</Text>
    </Pressable>
  );
}

export function Chip({ texto, activo, onPress, punto }: { texto: string; activo: boolean; onPress: () => void; punto?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      hitSlop={6}
      style={[s.chip, activo && { backgroundColor: color.acentoSuave, borderColor: color.acento }]}
    >
      {punto ? <View style={[s.punto, { backgroundColor: punto }]} /> : null}
      <Text style={[s.chipTxt, activo && { color: color.acento, fontWeight: '600' }]}>{texto}</Text>
    </Pressable>
  );
}

export function FilaChips({ children }: { children: ReactNode }) {
  return <View style={s.filaChips}>{children}</View>;
}

/** Campo numérico: solo confirma valores válidos; mientras el texto sea inválido lo marca en rojo. */
export function CampoNumero({
  etiqueta, valor, onCambio, min, max, entero, sufijo, ancho = 96,
}: {
  etiqueta: string;
  valor: number;
  onCambio: (v: number) => void;
  min?: number;
  max?: number;
  entero?: boolean;
  sufijo?: string;
  ancho?: number;
}) {
  const [txt, setTxt] = useState(String(valor));
  const [invalido, setInvalido] = useState(false);
  const [previo, setPrevio] = useState(valor);
  if (valor !== previo) {
    // El valor cambió desde fuera (p. ej. al restaurar valores por defecto): se ajusta en el render.
    setPrevio(valor);
    if (Number(txt.replace(',', '.')) !== valor) {
      setTxt(String(valor));
      setInvalido(false);
    }
  }

  const validar = (t: string) => {
    setTxt(t);
    const v = Number(t.replace(',', '.'));
    const ok = t.trim() !== '' && Number.isFinite(v) && (!entero || Number.isInteger(v))
      && (min === undefined || v >= min) && (max === undefined || v <= max);
    setInvalido(!ok);
    if (ok) onCambio(v);
  };
  const rango = [min !== undefined ? `≥ ${min}` : '', max !== undefined ? `≤ ${max}` : ''].filter(Boolean).join(' y ');
  return (
    <View style={s.campo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <View style={s.campoFila}>
        <TextInput
          value={txt}
          onChangeText={validar}
          onBlur={() => { if (invalido) { setTxt(String(valor)); setInvalido(false); } }}
          keyboardType={(entero ? 'number-pad' : 'decimal-pad') as KeyboardTypeOptions}
          accessibilityLabel={etiqueta}
          style={[s.input, { width: ancho }, invalido && { borderColor: color.error, backgroundColor: color.errorSuave }]}
        />
        {sufijo ? <Text style={s.sufijo}>{sufijo}</Text> : null}
      </View>
      {invalido ? <Text style={s.errorTxt}>{entero ? 'Entero ' : 'Número '}{rango}</Text> : null}
    </View>
  );
}

/** Selector + / − para enteros pequeños (servidores, buffer). `null` = ilimitado si se permite. */
export function Stepper({
  etiqueta, valor, onCambio, min = 0, max = 20, permiteInfinito,
}: {
  etiqueta: string;
  valor: number | null;
  onCambio: (v: number | null) => void;
  min?: number;
  max?: number;
  permiteInfinito?: boolean;
}) {
  const infinito = valor === null;
  const bajar = () => {
    if (infinito) onCambio(max);
    else if (valor > min) onCambio(valor - 1);
  };
  const subir = () => {
    if (infinito) return;
    if (valor < max) onCambio(valor + 1);
    else if (permiteInfinito) onCambio(null);
  };
  return (
    <View style={s.campo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <View style={s.stepper}>
        <Pressable accessibilityLabel={`Disminuir ${etiqueta}`} onPress={bajar} hitSlop={8} style={s.stepBtn}>
          <Ionicons name="remove" size={18} color={color.acento} />
        </Pressable>
        <Text style={s.stepValor}>{infinito ? '∞' : valor}</Text>
        <Pressable accessibilityLabel={`Aumentar ${etiqueta}`} onPress={subir} hitSlop={8} style={s.stepBtn}>
          <Ionicons name="add" size={18} color={color.acento} />
        </Pressable>
      </View>
    </View>
  );
}

export function Aviso({
  tipo, titulo, detalles, children,
}: {
  tipo: 'error' | 'aviso' | 'info' | 'exito';
  titulo: string;
  detalles?: string[];
  children?: ReactNode;
}) {
  const map = {
    error: { bg: color.errorSuave, fg: color.error, icono: 'alert-circle' as const },
    aviso: { bg: color.avisoSuave, fg: color.aviso, icono: 'warning' as const },
    info: { bg: color.acentoSuave, fg: color.acento, icono: 'information-circle' as const },
    exito: { bg: color.exitoSuave, fg: color.exito, icono: 'checkmark-circle' as const },
  }[tipo];
  return (
    <View style={[s.aviso, { backgroundColor: map.bg }]} accessibilityRole="alert">
      <View style={{ flexDirection: 'row', gap: esp.s, alignItems: 'flex-start' }}>
        <Ionicons name={map.icono} size={20} color={map.fg} />
        <Text style={[s.avisoTitulo, { color: map.fg }]}>{titulo}</Text>
      </View>
      {detalles?.map((d, i) => (
        <Text key={i} style={s.avisoDetalle}>• {d}</Text>
      ))}
      {children}
    </View>
  );
}

export const s = StyleSheet.create({
  card: {
    backgroundColor: color.superficie, borderRadius: radio, padding: esp.l, marginBottom: esp.m,
    borderWidth: 1, borderColor: color.borde,
  },
  titulo: { fontSize: 17, fontWeight: '700', color: color.tinta },
  sub: { fontSize: 13, color: color.tinta2, marginTop: 2 },
  boton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: esp.s,
    paddingVertical: 12, paddingHorizontal: esp.l, borderRadius: 10, minHeight: 48,
  },
  botonTxt: { fontSize: 15, fontWeight: '600' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 16, borderWidth: 1, borderColor: color.eje, backgroundColor: color.superficie, minHeight: 34,
  },
  chipTxt: { fontSize: 13, color: color.tinta },
  punto: { width: 10, height: 10, borderRadius: 5 },
  filaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.s, marginBottom: esp.m },
  campo: { marginBottom: esp.s, marginRight: esp.m },
  campoFila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etiqueta: { fontSize: 12, color: color.tinta2, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: color.eje, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 15, color: color.tinta, backgroundColor: color.superficie,
  },
  sufijo: { fontSize: 13, color: color.tinta2 },
  errorTxt: { fontSize: 11, color: color.error, marginTop: 2 },
  stepper: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: color.eje, borderRadius: 8,
    alignSelf: 'flex-start',
  },
  stepBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  stepValor: { minWidth: 28, textAlign: 'center', fontSize: 15, fontWeight: '600', color: color.tinta },
  aviso: { borderRadius: 10, padding: esp.m, marginBottom: esp.m, gap: 4 },
  avisoTitulo: { fontSize: 14, fontWeight: '600', flex: 1 },
  avisoDetalle: { fontSize: 13, color: color.tinta, marginLeft: 28 },
});
