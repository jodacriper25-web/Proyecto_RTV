import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { color, colorEscenario, esp } from '../../theme';
import type { EscenarioRes, Estimado } from '../../types/contract';
import { hora, num, pct } from '../../utils/format';

type Fila = {
  etiqueta: string;
  unidad: string;
  dato?: (e: EscenarioRes) => Estimado;
  fmt?: (v: number) => string;
  mejor?: 'min' | 'max';
  detalle?: (e: EscenarioRes) => string;
  servidores?: true;
};

/** Las 9 métricas que exige el enunciado del proyecto, en el mismo orden. */
const FILAS: Fila[] = [
  { etiqueta: 'Clientes atendidos', unidad: 'vehículos', dato: (e) => e.metricas.atendidos, fmt: (v) => num(v, 1), mejor: 'max' },
  {
    etiqueta: 'Clientes que abandonaron', unidad: 'vehículos', dato: (e) => e.metricas.abandonos, fmt: (v) => num(v, 1), mejor: 'min',
    detalle: (e) => `${num(e.metricas.abandonos_reneging.media, 1)} por espera · ${num(e.metricas.abandonos_balking.media, 1)} al llegar · ${pct(e.metricas.tasa_abandono.media)}`,
  },
  { etiqueta: 'Tiempo promedio de espera', unidad: 'min', dato: (e) => e.metricas.espera_promedio_min, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Tiempo máximo de espera', unidad: 'min', dato: (e) => e.metricas.espera_maxima_min, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Tiempo promedio en el sistema', unidad: 'min', dato: (e) => e.metricas.tiempo_sistema_promedio_min, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Longitud promedio de la cola', unidad: 'vehículos', dato: (e) => e.metricas.cola_promedio, fmt: (v) => num(v, 2), mejor: 'min' },
  { etiqueta: 'Longitud máxima de la cola', unidad: 'vehículos', dato: (e) => e.metricas.cola_maxima, fmt: (v) => num(v, 1), mejor: 'min' },
  { etiqueta: 'Utilización de cada servidor', unidad: '% del tiempo', servidores: true },
  { etiqueta: 'Tiempo total de simulación', unidad: 'min', dato: (e) => e.metricas.tiempo_total_sim_min, fmt: (v) => num(v, 1) },
];

const COL_ETIQUETA = 128;
const COL = 124;
const ALTO_FILA = 64;
const ALTO_LINEA_SRV = 17;

/**
 * Tabla de las 9 métricas obligatorias (columnas = escenarios). Valor = media entre réplicas;
 * debajo, el intervalo de confianza. ★ marca el mejor valor de cada fila.
 */
export function TablaMetricas({ escenarios, apertura, nivel }: { escenarios: EscenarioRes[]; apertura: string; nivel: string }) {
  const ids = escenarios.map((e) => e.id);
  const maxSrv = Math.max(...escenarios.map((e) => e.por_estacion.reduce((a, s) => a + s.servidores_n, 0)));
  const alto = (f: Fila) => (f.servidores ? Math.max(ALTO_FILA, 14 + maxSrv * ALTO_LINEA_SRV) : f.detalle ? ALTO_FILA + 14 : ALTO_FILA);

  const mejorDe = (f: Fila): string | null => {
    if (!f.dato || !f.mejor) return null;
    const vals = escenarios.map((e) => f.dato!(e).media);
    const objetivo = f.mejor === 'min' ? Math.min(...vals) : Math.max(...vals);
    const ganadores = escenarios.filter((_, i) => Math.abs(vals[i] - objetivo) < 1e-9);
    return ganadores.length === 1 ? ganadores[0].id : null;
  };

  return (
    <View style={{ marginBottom: esp.l }}>
    <View style={st.tabla}>
      {/* Columna fija de etiquetas */}
      <View style={{ width: COL_ETIQUETA }}>
        <View style={[st.celdaCab, st.cabEtiqueta]}><Text style={st.cabTxt}>Métrica</Text></View>
        {FILAS.map((f, i) => (
          <View key={f.etiqueta} style={[st.celdaEtiqueta, { height: alto(f) }, i % 2 === 1 && st.par]}>
            <Text style={st.etiqueta}>{i + 1}. {f.etiqueta}</Text>
            <Text style={st.unidad}>{f.unidad}</Text>
          </View>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={{ flexDirection: 'row' }}>
            {escenarios.map((e) => (
              <View key={e.id} style={[st.celdaCab, { width: COL }]}>
                <View style={[st.marca, { backgroundColor: colorEscenario(ids, e.id) }]} />
                <Text style={st.cabTxt} numberOfLines={2}>{e.id} · {e.nombre}</Text>
              </View>
            ))}
          </View>
          {FILAS.map((f, i) => {
            const mejor = mejorDe(f);
            return (
              <View key={f.etiqueta} style={[{ flexDirection: 'row' }, i % 2 === 1 && st.par]}>
                {escenarios.map((e) => (
                  <View key={e.id} style={[st.celda, { width: COL, height: alto(f) }]}>
                    {f.servidores ? (
                      e.por_estacion.flatMap((est) => est.servidores.map((sv, k) => (
                        <Text key={sv.id} style={[st.srv, sv.utilizacion.media > 0.85 && { fontWeight: '700' }]}>
                          {est.nombre.split(' ')[0]} {k + 1}: {pct(sv.utilizacion.media, 0)}
                        </Text>
                      )))
                    ) : (
                      <>
                        <Text style={[st.valor, mejor === e.id && { fontWeight: '800' }]}>
                          {mejor === e.id ? '★ ' : ''}{f.fmt!(f.dato!(e).media)}
                        </Text>
                        <Text style={st.ic}>IC {f.fmt!(f.dato!(e).ic[0])}–{f.fmt!(f.dato!(e).ic[1])}</Text>
                        {f.detalle ? <Text style={st.ic}>{f.detalle(e)}</Text> : null}
                        {f.etiqueta.startsWith('Tiempo total') ? (
                          <Text style={st.ic}>fin ≈ {hora(apertura, f.dato!(e).media)}</Text>
                        ) : null}
                      </>
                    )}
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
      <Text style={st.nota}>
        Media de las réplicas · IC {nivel} · ★ mejor valor · negrita en utilización = sobre 85 % · desliza la tabla →
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  tabla: { flexDirection: 'row', marginBottom: esp.s },
  celdaCab: {
    height: 52, paddingHorizontal: 8, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: color.eje, gap: 4,
  },
  cabEtiqueta: { paddingLeft: 0 },
  cabTxt: { fontSize: 12, fontWeight: '700', color: color.tinta },
  marca: { width: 12, height: 12, borderRadius: 3 },
  celdaEtiqueta: { justifyContent: 'center', paddingRight: 6, borderBottomWidth: 1, borderBottomColor: color.rejilla },
  etiqueta: { fontSize: 12, color: color.tinta, fontWeight: '600' },
  unidad: { fontSize: 11, color: color.tinta2 },
  celda: { paddingHorizontal: 8, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: color.rejilla },
  par: { backgroundColor: '#fafafa' },
  valor: { fontSize: 15, color: color.tinta, fontWeight: '600', fontVariant: ['tabular-nums'] },
  ic: { fontSize: 11, color: color.tinta2, fontVariant: ['tabular-nums'] },
  srv: { fontSize: 11, color: color.tinta, lineHeight: ALTO_LINEA_SRV, fontVariant: ['tabular-nums'] },
  nota: { fontSize: 11, color: color.tinta2 },
});
