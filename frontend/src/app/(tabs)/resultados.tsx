import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BarrasComparativas } from '../../components/charts/BarrasComparativas';
import { Histograma } from '../../components/charts/Histograma';
import { LineaCola } from '../../components/charts/LineaCola';
import { UtilizacionServidores } from '../../components/charts/UtilizacionServidores';
import { Recomendacion } from '../../components/resultados/Recomendacion';
import { TablaMetricas } from '../../components/resultados/TablaMetricas';
import { Aviso, Boton, Card, Chip, FilaChips, Insignia, Titulo } from '../../components/ui';
import { useApp } from '../../state/AppState';
import { color, colorEscenario, esp, radios } from '../../theme';
import type { EscenarioRes, Estimado } from '../../types/contract';
import { num, pct } from '../../utils/format';

type MetricaGrafica = {
  clave: string;
  titulo: string;
  dato: (e: EscenarioRes) => Estimado;
  fmt: (v: number) => string;
  eje: (v: number) => string;
  unidad: string;
};

/** Tick compacto: sin unidad y con decimales solo si el valor los tiene. */
const ejeNum = (v: number) => num(v, Number.isInteger(v) ? 0 : 1);
const ejePct = (v: number) => `${ejeNum(+(v * 100).toFixed(6))}`;

const METRICAS: MetricaGrafica[] = [
  { clave: 'w', titulo: 'Tiempo en sistema', dato: (e) => e.metricas.tiempo_sistema_promedio_min, fmt: (v) => `${num(v, 1)} min`, eje: ejeNum, unidad: 'min' },
  { clave: 'wq', titulo: 'Espera promedio', dato: (e) => e.metricas.espera_promedio_min, fmt: (v) => `${num(v, 1)} min`, eje: ejeNum, unidad: 'min' },
  { clave: 'wqmax', titulo: 'Espera máxima', dato: (e) => e.metricas.espera_maxima_min, fmt: (v) => `${num(v, 1)} min`, eje: ejeNum, unidad: 'min' },
  { clave: 'ab', titulo: 'Abandono', dato: (e) => e.metricas.tasa_abandono, fmt: (v) => pct(v, 1), eje: ejePct, unidad: '% de las llegadas' },
  { clave: 'lq', titulo: 'Cola promedio', dato: (e) => e.metricas.cola_promedio, fmt: (v) => num(v, 2), eje: ejeNum, unidad: 'vehículos' },
  { clave: 'lqmax', titulo: 'Cola máxima', dato: (e) => e.metricas.cola_maxima, fmt: (v) => num(v, 1), eje: ejeNum, unidad: 'vehículos' },
  { clave: 'at', titulo: 'Atendidos', dato: (e) => e.metricas.atendidos, fmt: (v) => num(v, 1), eje: ejeNum, unidad: 'vehículos' },
  { clave: 'tt', titulo: 'Tiempo total', dato: (e) => e.metricas.tiempo_total_sim_min, fmt: (v) => `${num(v, 0)} min`, eje: ejeNum, unidad: 'min' },
];

export default function Resultados() {
  const { resultado, resultadoDesactualizado } = useApp();
  const [metrica, setMetrica] = useState(METRICAS[0].clave);
  const [vistaCola, setVistaCola] = useState('total');
  const [escDetalle, setEscDetalle] = useState<string | null>(null);

  const ids = useMemo(() => resultado?.res.escenarios.map((e) => e.id) ?? [], [resultado]);

  if (!resultado) {
    return (
      <View style={st.vacio}>
        <View style={st.vacioCaja}>
          <View style={st.vacioIcono}><Ionicons name="bar-chart-outline" size={30} color={color.acento} /></View>
          <Text style={st.vacioTitulo}>Aún no hay resultados</Text>
          <Text style={st.vacioTxt}>Configura los escenarios y ejecuta la comparación.</Text>
          <Boton titulo="Ir a configuración" icono="options" onPress={() => router.navigate('/')} />
        </View>
      </View>
    );
  }

  const { res, req } = resultado;
  const nivel = `${num(res.meta.confianza * 100, 0)} %`;
  const m = METRICAS.find((x) => x.clave === metrica)!;
  const detalle = res.escenarios.find((e) => e.id === (escDetalle ?? res.comparacion.mejor)) ?? res.escenarios[0];
  const estaciones = res.escenarios[0].por_estacion;
  const etiqueta = (e: EscenarioRes) => `${e.id} · ${e.nombre}`;

  return (
    <ScrollView style={{ backgroundColor: color.plano }} contentContainerStyle={st.scroll}>
      <View style={st.meta} accessibilityLabel="Datos de la ejecución">
        <Insignia icono="layers-outline" texto={`${res.escenarios.length} escenarios`} />
        <Insignia icono="repeat-outline" texto={`${res.meta.replicas} réplicas`} />
        <Insignia icono="key-outline" texto={`semilla ${res.meta.semilla}`} />
        <Insignia icono="time-outline" texto={`jornada ${req.simulacion.apertura}–${req.simulacion.cierre_admision}`} />
        <Insignia icono="stopwatch-outline" texto={`calculado en ${num(res.meta.duracion_calculo_ms / 1000, 1)} s`} />
      </View>
      {resultadoDesactualizado ? (
        <Aviso tipo="aviso" titulo="La configuración cambió después de esta ejecución. Estos resultados corresponden a los parámetros anteriores." />
      ) : null}

      <Recomendacion res={res} />

      <Titulo nivel="seccion" icono="analytics-outline" sub="Valores medios de las réplicas con su intervalo de confianza.">Resultados por escenario</Titulo>

      <Card>
        <Titulo icono="grid-outline" sub="Las 9 métricas exigidas por el proyecto, por escenario.">Métricas obligatorias</Titulo>
        <TablaMetricas escenarios={res.escenarios} apertura={req.simulacion.apertura} nivel={nivel} />
      </Card>

      <Card>
        <Titulo icono="bar-chart-outline" sub="Elige la métrica. ★ = escenario recomendado.">Comparación entre escenarios</Titulo>
        <FilaChips>
          {METRICAS.map((x) => <Chip key={x.clave} texto={x.titulo} activo={x.clave === metrica} onPress={() => setMetrica(x.clave)} />)}
        </FilaChips>
        <BarrasComparativas
          nivel={nivel}
          formato={m.fmt}
          formatoEje={m.eje}
          tituloEje={`${m.titulo} (${m.unidad})`}
          items={res.escenarios.map((e) => ({
            id: e.id, etiqueta: etiqueta(e), color: colorEscenario(ids, e.id), valor: m.dato(e), destacado: e.id === res.comparacion.mejor,
          }))}
        />
      </Card>

      <Card>
        <Titulo icono="trending-up-outline" sub="Vehículos esperando a lo largo de la jornada (promedio entre réplicas).">Cola en el tiempo</Titulo>
        <FilaChips>
          <Chip texto="Todas las colas" activo={vistaCola === 'total'} onPress={() => setVistaCola('total')} />
          {estaciones.map((est) => (
            <Chip key={est.id} texto={est.nombre} activo={vistaCola === est.id} onPress={() => setVistaCola(est.id)} />
          ))}
        </FilaChips>
        <LineaCola
          apertura={req.simulacion.apertura}
          series={res.escenarios.map((e) => ({
            id: e.id,
            etiqueta: etiqueta(e),
            color: colorEscenario(ids, e.id),
            t: e.series.cola_vs_tiempo.t_min,
            y: vistaCola === 'total' ? e.series.cola_vs_tiempo.total : e.series.cola_vs_tiempo.por_estacion[vistaCola] ?? [],
          }))}
        />
      </Card>

      <Titulo nivel="seccion" icono="search-outline" sub="Elige un escenario para ver la carga de cada servidor y la distribución de la espera.">Detalle por escenario</Titulo>
      <FilaChips>
        {res.escenarios.map((e) => (
          <Chip key={e.id} texto={etiqueta(e)} punto={colorEscenario(ids, e.id)} activo={e.id === detalle.id} onPress={() => setEscDetalle(e.id)} />
        ))}
      </FilaChips>

      <Card>
        <Titulo icono="speedometer-outline" sub={`${etiqueta(detalle)} · cuello de botella: ${detalle.por_estacion.find((x) => x.id === res.comparacion.cuello_botella[detalle.id]?.estacion)?.nombre ?? '—'}`}>
          Utilización de cada servidor
        </Titulo>
        <UtilizacionServidores estaciones={detalle.por_estacion} colorSerie={colorEscenario(ids, detalle.id)} nivel={nivel} />
      </Card>

      <Card>
        <Titulo icono="hourglass-outline" sub={`${etiqueta(detalle)} · vehículos atendidos de todas las réplicas`}>Distribución de la espera</Titulo>
        <Histograma
          bordes={detalle.series.histograma_espera.bordes}
          frecuencias={detalle.series.histograma_espera.frecuencias}
          colorSerie={colorEscenario(ids, detalle.id)}
        />
      </Card>

      <Card>
        <Titulo icono="shield-checkmark-outline" sub={`Semiamplitud relativa del IC del tiempo en el sistema (objetivo ≤ ${pct(res.escenarios[0].precision.objetivo, 0)}).`}>Precisión de la simulación</Titulo>
        {res.escenarios.map((e, i) => {
          const p = e.precision;
          const ok = p.semiamplitud_relativa <= p.objetivo;
          return (
            <View key={e.id} style={[st.precision, i > 0 && st.precisionBorde]}>
              <View style={[st.marca, { backgroundColor: colorEscenario(ids, e.id) }]} />
              <View style={{ flex: 1 }}>
                <Text style={st.precisionNombre}>{etiqueta(e)}</Text>
                {ok ? null : <Text style={st.precisionNota}>Se recomiendan {p.replicas_recomendadas} réplicas</Text>}
              </View>
              <Insignia
                tipo={ok ? 'exito' : 'aviso'}
                icono={ok ? 'checkmark-circle' : 'warning'}
                texto={`±${pct(p.semiamplitud_relativa)}`}
              />
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  scroll: { padding: esp.l, paddingBottom: esp.xxl * 2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: esp.l },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: esp.xl, backgroundColor: color.plano },
  vacioCaja: {
    alignItems: 'center', gap: esp.m, padding: esp.xl, maxWidth: 360, width: '100%',
    backgroundColor: color.superficie, borderRadius: radios.l, borderWidth: 1, borderColor: color.borde,
  },
  vacioIcono: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: color.acentoSuave,
    alignItems: 'center', justifyContent: 'center',
  },
  vacioTitulo: { fontSize: 18, fontWeight: '700', color: color.tinta },
  vacioTxt: { fontSize: 14, color: color.tinta2, textAlign: 'center', lineHeight: 20 },
  precision: { flexDirection: 'row', alignItems: 'center', gap: esp.s, paddingVertical: esp.s },
  precisionBorde: { borderTopWidth: 1, borderTopColor: color.rejilla },
  marca: { width: 12, height: 12, borderRadius: 3 },
  precisionNombre: { fontSize: 14, color: color.tinta, fontWeight: '600' },
  precisionNota: { fontSize: 12, color: color.aviso, marginTop: 2 },
});
