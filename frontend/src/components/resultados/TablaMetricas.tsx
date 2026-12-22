import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { color, colorEscenario, esp, radios } from '../../theme';
import type { EscenarioRes, Estimado } from '../../types/contract';
import { hora, num, pct } from '../../utils/format';

type Fila = {
  etiqueta: string;
  unidad: string;
  dato?: (e: EscenarioRes) => Estimado;
  fmt?: (v: number) => string;
  mejor?: 'min' | 'max';
  detalle?: (e: EscenarioRes) => string[];
  servidores?: true;
};

/** Las 9 métricas que exige el enunciado del proyecto, en el mismo orden. */
const FILAS: Fila[] = [
  { etiqueta: 'Clientes atendidos', unidad: 'vehículos', dato: (e) => e.metricas.atendidos, fmt: (v) => num(v, 1), mejor: 'max' },
  {
    etiqueta: 'Clientes que abandonaron', unidad: 'vehículos', dato: (e) => e.metricas.abandonos, fmt: (v) => num(v, 1), mejor: 'min',
    detalle: (e) => [
      `${num(e.metricas.abandonos_reneging.media, 1)} por espera`,
      `${num(e.metricas.abandonos_balking.media, 1)} al llegar`,
      `${pct(e.metricas.tasa_abandono.media)} de las llegadas`,
    ],
  },
  { etiqueta: 'Tiempo promedio de espera', unidad: 'min', dato: (e) => e.metricas.espera_promedio_min, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Tiempo máximo de espera', unidad: 'min', dato: (e) => e.metricas.espera_maxima_min, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Tiempo promedio en el sistema', unidad: 'min', dato: (e) => e.metricas.tiempo_sistema_promedio_min, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Longitud promedio de la cola', unidad: 'vehículos', dato: (e) => e.metricas.cola_promedio, fmt: (v) => num(v, 2), mejor: 'min' },
  { etiqueta: 'Longitud máxima de la cola', unidad: 'vehículos', dato: (e) => e.metricas.cola_maxima, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Utilización de cada servidor', unidad: '% del tiempo', servidores: true },
  { etiqueta: 'Tiempo total de simulación', unidad: 'min', dato: (e) => e.metricas.tiempo_total_sim_min, fmt: (v) => num(v, 1) },
];

const COL_MIN = 124;
const PAD_V = 10;
const ALTO_MIN = 44;

/**
 * Tabla de las 9 métricas obligatorias (columnas = escenarios). Valor = media entre réplicas;
 * debajo, el intervalo de confianza. ★ marca el mejor valor de cada fila.
 *
 * La columna de métricas queda fija y las de escenarios se desplazan en horizontal si no caben.
 * La altura de cada fila se mide a partir del contenido real de sus celdas (sin alturas fijas),
 * así el texto nunca se recorta ni se encima aunque cambien la fuente o el ancho.
 */
export function TablaMetricas({ escenarios, apertura, nivel }: { escenarios: EscenarioRes[]; apertura: string; nivel: string }) {
  const ids = escenarios.map((e) => e.id);
  const [ancho, setAncho] = useState(0);
  const [medidas, setMedidas] = useState<Record<string, number>>({});
  const [previos, setPrevios] = useState(escenarios);
  if (previos !== escenarios) {
    // Nuevos resultados: se descartan las medidas anteriores (se ajusta en el render).
    setPrevios(escenarios);
    setMedidas({});
  }

  const colEtiqueta = ancho > 0 && ancho < 420 ? 118 : 156;
  const disponible = Math.max(0, ancho - colEtiqueta);
  const col = Math.max(COL_MIN, Math.floor(disponible / Math.max(1, escenarios.length)));
  const desborda = ancho > 0 && col * escenarios.length > disponible + 0.5;

  const medir = (clave: string) => (ev: LayoutChangeEvent) => {
    const h = Math.ceil(ev.nativeEvent.layout.height);
    setMedidas((m) => (m[clave] === h ? m : { ...m, [clave]: h }));
  };
  const alto = (fila: string) => {
    let max = 0;
    for (const k in medidas) if (k.startsWith(`${fila}:`)) max = Math.max(max, medidas[k]);
    return Math.max(ALTO_MIN, max + PAD_V * 2);
  };

  const mejorDe = (f: Fila): string | null => {
    if (!f.dato || !f.mejor) return null;
    const vals = escenarios.map((e) => f.dato!(e).media);
    const objetivo = f.mejor === 'min' ? Math.min(...vals) : Math.max(...vals);
    const ganadores = escenarios.filter((_, i) => Math.abs(vals[i] - objetivo) < 1e-9);
    return ganadores.length === 1 ? ganadores[0].id : null;
  };

  return (
    <View>
      <View style={st.marco} onLayout={(ev) => setAncho(Math.floor(ev.nativeEvent.layout.width))}>
        {/* Columna fija de etiquetas */}
        <View style={[{ width: colEtiqueta }, st.colFija, desborda && st.colFijaSombra]}>
          <View style={[st.celdaCab, { height: alto('cab') }]}>
            <View onLayout={medir('cab:etq')}><Text style={st.cabTxt}>Métrica</Text></View>
          </View>
          {FILAS.map((f, i) => (
            <View key={f.etiqueta} style={[st.celdaEtiqueta, { height: alto(String(i)) }, i % 2 === 1 && st.par]}>
              <View onLayout={medir(`${i}:etq`)}>
                <Text style={st.etiqueta}>{i + 1}. {f.etiqueta}</Text>
                <Text style={st.unidad}>{f.unidad}</Text>
              </View>
            </View>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={desborda} scrollEnabled={desborda} style={{ flex: 1 }}>
          <View>
            <View style={st.filaRow}>
              {escenarios.map((e) => (
                <View key={e.id} style={[st.celdaCab, { width: col, height: alto('cab') }]}>
                  <View onLayout={medir(`cab:${e.id}`)} style={st.cabEsc}>
                    <View style={[st.marca, { backgroundColor: colorEscenario(ids, e.id) }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={st.cabId}>{e.id}</Text>
                      <Text style={st.cabNombre}>{e.nombre}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
            {FILAS.map((f, i) => {
              const mejor = mejorDe(f);
              return (
                <View key={f.etiqueta} style={[st.filaRow, i % 2 === 1 && st.par]}>
                  {escenarios.map((e) => {
                    const esMejor = mejor === e.id;
                    return (
                      <View key={e.id} style={[st.celda, { width: col, height: alto(String(i)) }, esMejor && st.celdaMejor]}>
                        <View onLayout={medir(`${i}:${e.id}`)}>
                          {f.servidores ? (
                            <View style={{ gap: 2 }}>
                              {e.por_estacion.flatMap((est) => est.servidores.map((sv, k) => {
                                const alta = sv.utilizacion.media > 0.85;
                                return (
                                  <View key={sv.id} style={st.srvFila}>
                                    <Text style={st.srvNombre}>{est.nombre.split(' ')[0]} {k + 1}</Text>
                                    <Text style={[st.srvValor, alta && st.srvAlta]}>{pct(sv.utilizacion.media, 0)}</Text>
                                  </View>
                                );
                              }))}
                            </View>
                          ) : (
                            <>
                              <Text style={[st.valor, esMejor && st.valorMejor]}>
                                {esMejor ? '★ ' : ''}{f.fmt!(f.dato!(e).media)}
                              </Text>
                              <Text style={st.ic}>IC {f.fmt!(f.dato!(e).ic[0])}–{f.fmt!(f.dato!(e).ic[1])}</Text>
                              {f.detalle?.(e).map((d) => <Text key={d} style={st.ic}>{d}</Text>)}
                              {f.etiqueta.startsWith('Tiempo total') ? (
                                <Text style={st.ic}>fin ≈ {hora(apertura, f.dato!(e).media)}</Text>
                              ) : null}
                            </>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
      <Text style={st.nota}>
        Media de las réplicas · IC {nivel} · ★ mejor valor · negrita en utilización = sobre 85 %
        {desborda ? ' · desliza la tabla →' : ''}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  marco: {
    flexDirection: 'row', borderWidth: 1, borderColor: color.borde, borderRadius: radios.m, overflow: 'hidden',
    backgroundColor: color.superficie,
  },
  colFija: { backgroundColor: color.superficie, zIndex: 1, borderRightWidth: 1, borderRightColor: color.borde },
  colFijaSombra: { boxShadow: '3px 0px 6px -3px rgba(16,24,40,0.18)' },
  filaRow: { flexDirection: 'row' },
  celdaCab: {
    paddingHorizontal: 10, justifyContent: 'center', backgroundColor: color.superficieAlt,
    borderBottomWidth: 1, borderBottomColor: color.eje,
  },
  cabTxt: { fontSize: 12, fontWeight: '700', color: color.tinta2, textTransform: 'uppercase', letterSpacing: 0.4 },
  cabEsc: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  cabId: { fontSize: 14, fontWeight: '800', color: color.tinta, lineHeight: 16 },
  cabNombre: { fontSize: 12, fontWeight: '600', color: color.tinta2, lineHeight: 16 },
  marca: { width: 12, height: 12, borderRadius: 3, marginTop: 2 },
  celdaEtiqueta: { justifyContent: 'center', paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: color.rejilla },
  etiqueta: { fontSize: 12, color: color.tinta, fontWeight: '600', lineHeight: 16 },
  unidad: { fontSize: 11, color: color.tinta2, lineHeight: 15, marginTop: 1 },
  celda: { paddingHorizontal: 10, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: color.rejilla },
  celdaMejor: { backgroundColor: color.acentoSuave },
  par: { backgroundColor: color.superficieAlt },
  valor: { fontSize: 15, color: color.tinta, fontWeight: '600', fontVariant: ['tabular-nums'], lineHeight: 20 },
  valorMejor: { fontWeight: '800', color: color.acento },
  ic: { fontSize: 11, color: color.tinta2, fontVariant: ['tabular-nums'], lineHeight: 15 },
  srvFila: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  srvNombre: { fontSize: 11, color: color.tinta2, lineHeight: 16, flexShrink: 1 },
  srvValor: { fontSize: 11, color: color.tinta, lineHeight: 16, fontVariant: ['tabular-nums'] },
  srvAlta: { fontWeight: '800' },
  nota: { fontSize: 11, color: color.tinta2, marginTop: esp.s, lineHeight: 16 },
});
