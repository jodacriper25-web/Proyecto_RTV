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

import { color, esp, radio, radios, sombra, tipo } from '../theme';

type Icono = keyof typeof Ionicons.glyphMap;

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/**
 * Encabezado. `nivel="tarjeta"` (por defecto) va dentro de una Card; `nivel="seccion"` separa
 * bloques de la pantalla fuera de las tarjetas.
 */
export function Titulo({
  children, sub, icono, nivel = 'tarjeta',
}: { children: ReactNode; sub?: string; icono?: Icono; nivel?: 'tarjeta' | 'seccion' }) {
  const seccion = nivel === 'seccion';
  return (
    <View style={seccion ? s.tituloSeccionCaja : s.tituloCaja}>
      <View style={s.tituloFila}>
        {icono ? (
          <View style={s.tituloIcono}><Ionicons name={icono} size={16} color={color.acento} /></View>
        ) : null}
        <Text style={seccion ? s.tituloSeccion : s.titulo} accessibilityRole="header">{children}</Text>
      </View>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Separador() {
  return <View style={s.separador} />;
}

const VARIANTES = {
  primario: { bg: color.acento, bgPres: color.acentoPresionado, borde: color.acento, fg: '#ffffff' },
  secundario: { bg: color.superficie, bgPres: color.acentoSuave, borde: color.acentoBorde, fg: color.acento },
  peligro: { bg: color.superficie, bgPres: color.errorSuave, borde: color.errorBorde, fg: color.error },
} as const;

export function Boton({
  titulo, onPress, variante = 'primario', icono, deshabilitado, cargando, compacto,
}: {
  titulo: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'peligro';
  icono?: Icono;
  deshabilitado?: boolean;
  cargando?: boolean;
  compacto?: boolean;
}) {
  const v = VARIANTES[variante];
  const inactivo = !!deshabilitado && !cargando;
  const fg = inactivo ? color.tintaDeshabilitada : v.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: !!deshabilitado, busy: !!cargando }}
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        s.boton,
        compacto && s.botonCompacto,
        { backgroundColor: pressed ? v.bgPres : v.bg, borderColor: v.borde },
        variante === 'primario' && !inactivo && sombra.tarjeta,
        inactivo && { backgroundColor: color.deshabilitado, borderColor: color.deshabilitado },
        cargando && { opacity: 0.85 },
      ]}
    >
      {cargando ? <ActivityIndicator size="small" color={fg} /> : icono ? <Ionicons name={icono} size={18} color={fg} /> : null}
      <Text style={[s.botonTxt, compacto && s.botonTxtCompacto, { color: fg }]}>{titulo}</Text>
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
      style={({ pressed }) => [
        s.chip,
        activo && s.chipActivo,
        pressed && !activo && { backgroundColor: color.superficieAlt },
      ]}
    >
      {punto ? <View style={[s.punto, { backgroundColor: punto }]} /> : null}
      <Text style={[s.chipTxt, activo && s.chipTxtActivo]}>{texto}</Text>
    </Pressable>
  );
}

export function FilaChips({ children }: { children: ReactNode }) {
  return <View style={s.filaChips}>{children}</View>;
}

/** Etiqueta pequeña tipo píldora para datos de contexto y estados. */
export function Insignia({
  texto, icono, tipo: t = 'neutro',
}: { texto: string; icono?: Icono; tipo?: 'neutro' | 'acento' | 'exito' | 'aviso' | 'error' }) {
  const map = {
    neutro: { bg: color.superficie, borde: color.borde, fg: color.tinta2 },
    acento: { bg: color.acentoSuave, borde: color.acentoBorde, fg: color.acento },
    exito: { bg: color.exitoSuave, borde: color.exitoBorde, fg: color.exito },
    aviso: { bg: color.avisoSuave, borde: color.avisoBorde, fg: color.aviso },
    error: { bg: color.errorSuave, borde: color.errorBorde, fg: color.error },
  }[t];
  return (
    <View style={[s.insignia, { backgroundColor: map.bg, borderColor: map.borde }]}>
      {icono ? <Ionicons name={icono} size={13} color={map.fg} /> : null}
      <Text style={[s.insigniaTxt, { color: map.fg }]}>{texto}</Text>
    </View>
  );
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
          style={[s.input, { width: ancho }, invalido && s.inputInvalido]}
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
  const puedeBajar = infinito || valor > min;
  const puedeSubir = !infinito && (valor < max || !!permiteInfinito);
  return (
    <View style={s.campo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <View style={s.stepper}>
        <Pressable accessibilityLabel={`Disminuir ${etiqueta}`} onPress={bajar} hitSlop={8} disabled={!puedeBajar}
          style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: color.acentoSuave }]}>
          <Ionicons name="remove" size={18} color={puedeBajar ? color.acento : color.tintaDeshabilitada} />
        </Pressable>
        <Text style={s.stepValor}>{infinito ? '∞' : valor}</Text>
        <Pressable accessibilityLabel={`Aumentar ${etiqueta}`} onPress={subir} hitSlop={8} disabled={!puedeSubir}
          style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: color.acentoSuave }]}>
          <Ionicons name="add" size={18} color={puedeSubir ? color.acento : color.tintaDeshabilitada} />
        </Pressable>
      </View>
    </View>
  );
}

/** Banner de estado: éxito, advertencia, error o información. Icono + texto: el color nunca va solo. */
export function Aviso({
  tipo: t, titulo, detalles, children,
}: {
  tipo: 'error' | 'aviso' | 'info' | 'exito';
  titulo: string;
  detalles?: string[];
  children?: ReactNode;
}) {
  const map = {
    error: { bg: color.errorSuave, borde: color.errorBorde, fg: color.error, icono: 'alert-circle' as const },
    aviso: { bg: color.avisoSuave, borde: color.avisoBorde, fg: color.aviso, icono: 'warning' as const },
    info: { bg: color.acentoSuave, borde: color.acentoBorde, fg: color.acento, icono: 'information-circle' as const },
    exito: { bg: color.exitoSuave, borde: color.exitoBorde, fg: color.exito, icono: 'checkmark-circle' as const },
  }[t];
  return (
    <View
      style={[s.aviso, { backgroundColor: map.bg, borderColor: map.borde, borderLeftColor: map.fg }]}
      accessibilityRole={t === 'error' || t === 'aviso' ? 'alert' : undefined}
    >
      <View style={s.avisoFila}>
        <Ionicons name={map.icono} size={20} color={map.fg} />
        <Text style={[s.avisoTitulo, { color: map.fg }]}>{titulo}</Text>
      </View>
      {detalles?.length ? (
        <View style={s.avisoDetalles}>
          {detalles.map((d, i) => (
            <Text key={i} style={s.avisoDetalle}>• {d}</Text>
          ))}
        </View>
      ) : null}
      {children ? <View style={s.avisoHijos}>{children}</View> : null}
    </View>
  );
}

export const s = StyleSheet.create({
  card: {
    backgroundColor: color.superficie, borderRadius: radio, padding: esp.l, marginBottom: esp.l,
    borderWidth: 1, borderColor: color.borde, ...sombra.tarjeta,
  },
  tituloCaja: { marginBottom: esp.m },
  tituloSeccionCaja: { marginTop: esp.s, marginBottom: esp.m, paddingHorizontal: 2 },
  tituloFila: { flexDirection: 'row', alignItems: 'center', gap: esp.s },
  tituloIcono: {
    width: 28, height: 28, borderRadius: radios.s, backgroundColor: color.acentoSuave,
    alignItems: 'center', justifyContent: 'center',
  },
  titulo: { fontSize: tipo.seccion, fontWeight: '700', color: color.tinta, flexShrink: 1 },
  tituloSeccion: { fontSize: tipo.titulo, fontWeight: '800', color: color.tinta, flexShrink: 1, letterSpacing: -0.2 },
  sub: { fontSize: tipo.pequeno, color: color.tinta2, marginTop: 4, lineHeight: 18 },
  separador: { height: 1, backgroundColor: color.borde, marginVertical: esp.l },
  boton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: esp.s,
    paddingVertical: 12, paddingHorizontal: esp.l, borderRadius: radios.m, minHeight: 48, borderWidth: 1,
  },
  botonCompacto: { minHeight: 40, paddingVertical: 8, paddingHorizontal: esp.m },
  botonTxt: { fontSize: tipo.cuerpo, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  botonTxtCompacto: { fontSize: 14 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: radios.pill, borderWidth: 1, borderColor: color.eje, backgroundColor: color.superficie, minHeight: 34,
  },
  chipActivo: { backgroundColor: color.acentoSuave, borderColor: color.acento },
  chipTxt: { fontSize: tipo.pequeno, color: color.tinta },
  chipTxtActivo: { color: color.acento, fontWeight: '700' },
  punto: { width: 10, height: 10, borderRadius: 5 },
  filaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.s, marginBottom: esp.m },
  insignia: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 10,
    borderRadius: radios.pill, borderWidth: 1,
  },
  insigniaTxt: { fontSize: tipo.mini, fontWeight: '600', fontVariant: ['tabular-nums'] },
  campo: { marginBottom: esp.m, marginRight: esp.m },
  campoFila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etiqueta: { fontSize: tipo.mini, color: color.tinta2, marginBottom: 6, fontWeight: '600' },
  input: {
    borderWidth: 1, borderColor: color.bordeCampo, borderRadius: radios.m, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: tipo.cuerpo, color: color.tinta, backgroundColor: color.superficie, minHeight: 44,
  },
  inputInvalido: { borderColor: color.error, borderWidth: 1.5, backgroundColor: color.errorSuave },
  sufijo: { fontSize: tipo.pequeno, color: color.tinta2 },
  errorTxt: { fontSize: tipo.micro, color: color.error, marginTop: 4, fontWeight: '600' },
  stepper: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: color.bordeCampo, borderRadius: radios.m,
    alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: color.superficie,
  },
  stepBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  stepValor: {
    minWidth: 36, textAlign: 'center', fontSize: tipo.cuerpo, fontWeight: '700', color: color.tinta,
    fontVariant: ['tabular-nums'],
  },
  aviso: {
    borderRadius: radios.m, padding: esp.m, marginBottom: esp.m, borderWidth: 1, borderLeftWidth: 4,
  },
  avisoFila: { flexDirection: 'row', gap: esp.s, alignItems: 'flex-start' },
  avisoTitulo: { fontSize: 14, fontWeight: '700', flex: 1, lineHeight: 20 },
  avisoDetalles: { marginTop: 6, marginLeft: 28, gap: 3 },
  avisoDetalle: { fontSize: tipo.pequeno, color: color.tinta, lineHeight: 18 },
  avisoHijos: { marginTop: esp.s, marginLeft: 28 },
});
