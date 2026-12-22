import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { api, ApiError, normalizarUrl } from '../../api/client';
import { DistEditor } from '../../components/DistEditor';
import { ScenarioEditor } from '../../components/ScenarioEditor';
import { Aviso, Boton, CampoNumero, Card, Chip, FilaChips, Separador, Stepper, Titulo, s as ui } from '../../components/ui';
import { useApp } from '../../state/AppState';
import { colorEscenario, color, esp, radios, sombra } from '../../theme';
import type { Config, DistSimple } from '../../types/contract';
import { hora, num } from '../../utils/format';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const aMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

function lambdaMediaH(c: Config): number {
  const T = aMin(c.simulacion.cierre_admision) - aMin(c.simulacion.apertura);
  if (T <= 0) return 0;
  if (c.llegadas.tipo === 'poisson') return c.llegadas.lambda_h ?? 0;
  const total = (c.llegadas.tramos ?? []).reduce(
    (a, t) => a + t.lambda_h * Math.max(0, Math.min(T, t.hasta_min) - Math.max(0, t.desde_min)), 0);
  return total / T;
}

export default function Configuracion() {
  const app = useApp();
  const { config } = app;
  const [escSel, setEscSel] = useState(0);
  const [prueba, setPrueba] = useState<{ ok: boolean; msg: string; detalles?: string[] } | null>(null);
  const [probando, setProbando] = useState(false);

  const probar = async () => {
    setProbando(true);
    setPrueba(null);
    try {
      const h = await api.health(app.baseUrl);
      setPrueba({ ok: true, msg: `Conectado · API v${h.version_api}` });
    } catch (e) {
      const err = e as ApiError;
      setPrueba({ ok: false, msg: err.message, detalles: err.detalles });
    } finally {
      setProbando(false);
    }
  };

  const restaurar = () => {
    if (!config) return void app.cargarDefaults();
    Alert.alert('Cargar valores del servidor', 'Se reemplazarán todos los parámetros y escenarios editados.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Reemplazar', style: 'destructive', onPress: () => void app.cargarDefaults() },
    ]);
  };

  const ids = config?.escenarios.map((e) => e.id) ?? [];
  const esc = config?.escenarios[Math.min(escSel, (config?.escenarios.length ?? 1) - 1)];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.plano }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled">
        {/* --- Conexión ----------------------------------------------------------------- */}
        <Card>
          <Titulo icono="server-outline" sub="La PC con el backend y el celular deben estar en la misma red Wi-Fi.">Backend</Titulo>
          <Text style={ui.etiqueta}>URL base</Text>
          <TextInput
            value={app.baseUrl}
            onChangeText={app.setBaseUrl}
            onBlur={() => app.setBaseUrl(normalizarUrl(app.baseUrl))}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="http://192.168.1.10:8000"
            style={[ui.input, { marginBottom: esp.m }]}
            accessibilityLabel="URL base del backend"
          />
          <View style={st.fila}>
            <View style={{ flex: 1 }}><Boton titulo="Probar conexión" variante="secundario" icono="pulse" onPress={probar} cargando={probando} /></View>
            <View style={{ flex: 1 }}><Boton titulo="Valores del servidor" variante="secundario" icono="cloud-download-outline" onPress={restaurar} cargando={app.cargandoDefaults} /></View>
          </View>
          {prueba ? <View style={{ marginTop: esp.m, marginBottom: -esp.m }}><Aviso tipo={prueba.ok ? 'exito' : 'error'} titulo={prueba.msg} detalles={prueba.detalles} /></View> : null}
        </Card>

        {!config ? (
          app.errorDefaults ? (
            <Aviso tipo="error" titulo={`No se pudo cargar la configuración inicial. ${app.errorDefaults.message}`} detalles={app.errorDefaults.detalles}>
              <View style={{ alignSelf: 'flex-start' }}>
                <Boton titulo="Reintentar" icono="refresh" compacto onPress={() => void app.cargarDefaults()} />
              </View>
            </Aviso>
          ) : (
            <Card style={st.centro}>
              <ActivityIndicator size="large" color={color.acento} />
              <Text style={ui.sub}>Cargando configuración del backend…</Text>
            </Card>
          )
        ) : (
          <>
            <ParametrosGenerales config={config} editar={app.editar} />

            {/* --- Escenarios ----------------------------------------------------------- */}
            <Titulo nivel="seccion" icono="layers-outline" sub="Toca un escenario para editarlo. El color identifica al escenario en todas las gráficas.">Escenarios</Titulo>
            <FilaChips>
              {config.escenarios.map((e, i) => (
                <Chip key={e.id} texto={`${e.id} · ${e.nombre}`} activo={i === escSel} punto={colorEscenario(ids, e.id)} onPress={() => setEscSel(i)} />
              ))}
            </FilaChips>
            {esc ? (
              <ScenarioEditor
                escenario={esc}
                colorSerie={colorEscenario(ids, esc.id)}
                pDiesel={config.vehiculos.prob_diesel}
                lambdaMediaH={lambdaMediaH(config)}
                onCambio={(cambio) => app.editar((c) => cambio(c.escenarios[escSel]))}
              />
            ) : null}
          </>
        )}
      </ScrollView>

      <BarraEjecutar />
    </KeyboardAvoidingView>
  );
}

function ParametrosGenerales({ config, editar }: { config: Config; editar: (f: (c: Config) => void) => void }) {
  const sim = config.simulacion;
  const ab = config.abandono;
  const tramos = config.llegadas.tramos ?? [];
  return (
    <Card>
      <Titulo icono="settings-outline" sub="Comunes a todos los escenarios (así la comparación es justa).">Parámetros de la simulación</Titulo>
      <View style={st.wrap}>
        <CampoNumero etiqueta="Réplicas" valor={sim.replicas} entero min={2} max={500} onCambio={(v) => editar((c) => { c.simulacion.replicas = v; })} />
        <CampoNumero etiqueta="Semilla" valor={sim.semilla} entero min={0} max={4294967295} ancho={120} onCambio={(v) => editar((c) => { c.simulacion.semilla = v; })} />
        <CampoHora etiqueta="Apertura" valor={sim.apertura} onCambio={(v) => editar((c) => { c.simulacion.apertura = v; })} />
        <CampoHora etiqueta="Cierre de admisión" valor={sim.cierre_admision} onCambio={(v) => editar((c) => { c.simulacion.cierre_admision = v; })} />
        <CampoNumero etiqueta="Vehículos diésel" valor={Math.round(config.vehiculos.prob_diesel * 100)} entero min={0} max={100} sufijo="%"
          onCambio={(v) => editar((c) => { c.vehiculos.prob_diesel = v / 100; })} />
      </View>

      <Separador />
      <Text style={st.subtitulo}>Llegadas (vehículos por hora)</Text>
      {config.llegadas.tipo === 'poisson' ? (
        <CampoNumero etiqueta="Tasa constante" valor={config.llegadas.lambda_h ?? 0} min={0} max={1000} sufijo="veh/h"
          onCambio={(v) => editar((c) => { c.llegadas.lambda_h = v; })} />
      ) : (
        <View style={st.wrap}>
          {tramos.map((t, i) => (
            <CampoNumero key={i} etiqueta={`${hora(sim.apertura, t.desde_min)}–${hora(sim.apertura, t.hasta_min)}`} valor={t.lambda_h} min={0} max={1000}
              ancho={72} onCambio={(v) => editar((c) => { c.llegadas.tramos![i].lambda_h = v; })} />
          ))}
        </View>
      )}

      <Separador />
      <Text style={st.subtitulo}>Abandono en la cola de caja</Text>
      <View style={[st.filaSwitch, ab.activo && st.filaSwitchActiva]}>
        <Ionicons name={ab.activo ? 'walk-outline' : 'remove-circle-outline'} size={18} color={ab.activo ? color.acento : color.tinta2} />
        <Text style={[st.switchTxt, ab.activo && { color: color.acento }]}>{ab.activo ? 'Activo' : 'Desactivado'}</Text>
        <Switch
          value={ab.activo}
          onValueChange={(v) => editar((c) => { c.abandono.activo = v; })}
          accessibilityLabel="Abandono activo"
          trackColor={{ true: color.acento, false: color.eje }}
          thumbColor={color.superficie}
          {...(Platform.OS === 'web' ? { activeThumbColor: color.superficie } : {})}
        />
      </View>
      {ab.activo ? (
        <>
          <Text style={ui.etiqueta}>Paciencia (tiempo máximo que un cliente tolera esperar)</Text>
          <DistEditor valor={ab.paciencia} onCambio={(d) => editar((c) => { c.abandono.paciencia = d as DistSimple; })} />
          <View style={{ marginTop: esp.s }}>
            <Stepper etiqueta="Desiste al llegar si la cola tiene ≥ (∞ = nunca)" valor={ab.balking_umbral ?? null} min={1} max={500} permiteInfinito
              onCambio={(v) => editar((c) => { c.abandono.balking_umbral = v; })} />
          </View>
        </>
      ) : null}

      <Separador />
      <Text style={st.subtitulo}>Pesos para elegir el mejor escenario</Text>
      <View style={st.wrap}>
        {([
          ['tiempo_sistema', 'Tiempo en sistema'],
          ['tasa_abandono', 'Abandono'],
          ['espera_promedio', 'Espera prom.'],
          ['espera_maxima', 'Espera máx.'],
          ['cola_promedio', 'Cola prom.'],
        ] as const).map(([k, et]) => (
          <CampoNumero key={k} etiqueta={et} valor={config.comparacion.pesos[k] ?? 0} min={0} max={1} ancho={72}
            onCambio={(v) => editar((c) => { c.comparacion.pesos[k] = v; })} />
        ))}
      </View>
    </Card>
  );
}

function CampoHora({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  const [txt, setTxt] = useState(valor);
  const [previo, setPrevio] = useState(valor);
  if (valor !== previo) {
    // El valor cambió desde fuera (p. ej. al cargar los valores del servidor): se ajusta en el render.
    setPrevio(valor);
    setTxt(valor);
  }
  const ok = HHMM.test(txt);
  return (
    <View style={ui.campo}>
      <Text style={ui.etiqueta}>{etiqueta}</Text>
      <TextInput value={txt} maxLength={5} keyboardType="numbers-and-punctuation" placeholder="HH:MM" accessibilityLabel={etiqueta}
        onChangeText={(t) => { setTxt(t); if (HHMM.test(t)) onCambio(t); }}
        onBlur={() => !ok && setTxt(valor)}
        style={[ui.input, { width: 80 }, !ok && { borderColor: color.error, backgroundColor: color.errorSuave }]} />
      {!ok ? <Text style={ui.errorTxt}>Formato HH:MM</Text> : null}
    </View>
  );
}

function BarraEjecutar() {
  const { config, ejecucion, ejecutar, cancelar, resultado, resultadoDesactualizado } = useApp();
  const [ahora, setAhora] = useState(() => Date.now());
  const ejecutando = ejecucion.estado === 'ejecutando';
  useEffect(() => {
    if (!ejecutando) return;
    const id = setInterval(() => setAhora(Date.now()), 500);
    return () => clearInterval(id);
  }, [ejecutando]);
  const seg = ejecutando ? Math.max(0, Math.floor((ahora - ejecucion.inicio) / 1000)) : 0;

  const n = config?.escenarios.length ?? 0;
  const r = config?.simulacion.replicas ?? 0;
  return (
    <View style={st.barra}>
      {ejecucion.estado === 'error' ? (
        <View style={{ marginBottom: -esp.s }}>
          <Aviso tipo="error" titulo={ejecucion.error.message} detalles={ejecucion.error.detalles.slice(0, 6)} />
        </View>
      ) : null}
      {ejecutando ? (
        <View style={st.ejecutando} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.acento} />
          <View style={{ flex: 1 }}>
            <Text style={st.ejecutandoTitulo}>Simulando…</Text>
            <Text style={st.ejecutandoSub}>{n} escenarios × {r} réplicas · {seg} s</Text>
          </View>
          <Boton titulo="Cancelar" variante="peligro" icono="close" compacto onPress={cancelar} />
        </View>
      ) : (
        <>
          <Boton titulo="Ejecutar comparación" icono="play" onPress={() => void ejecutar()} deshabilitado={!config} />
          {resultado && resultadoDesactualizado ? (
            <View style={st.notaFila}>
              <Ionicons name="information-circle-outline" size={14} color={color.aviso} />
              <Text style={st.nota}>Cambiaste parámetros desde la última ejecución ({num(n, 0)} escenarios).</Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  scroll: { padding: esp.l, paddingBottom: esp.xxl * 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  centro: { alignItems: 'center', paddingVertical: esp.xxl, gap: esp.m },
  subtitulo: { fontSize: 15, fontWeight: '700', color: color.tinta, marginBottom: esp.m },
  filaSwitch: {
    flexDirection: 'row', alignItems: 'center', gap: esp.s, marginBottom: esp.m,
    paddingVertical: esp.s, paddingHorizontal: esp.m, borderRadius: radios.m,
    borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieAlt,
  },
  filaSwitchActiva: { borderColor: color.acentoBorde, backgroundColor: color.acentoSuave },
  switchTxt: { flex: 1, fontSize: 15, fontWeight: '600', color: color.tinta2 },
  barra: {
    paddingHorizontal: esp.l, paddingTop: esp.m, paddingBottom: esp.m, backgroundColor: color.superficie,
    borderTopWidth: 1, borderTopColor: color.borde, gap: esp.s, ...sombra.barraInferior,
  },
  ejecutando: {
    flexDirection: 'row', alignItems: 'center', gap: esp.m, padding: esp.m, borderRadius: radios.m,
    backgroundColor: color.acentoSuave, borderWidth: 1, borderColor: color.acentoBorde,
  },
  ejecutandoTitulo: { fontSize: 15, fontWeight: '700', color: color.acento },
  ejecutandoSub: { fontSize: 13, color: color.tinta, fontVariant: ['tabular-nums'], marginTop: 1 },
  notaFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  nota: { fontSize: 12, color: color.aviso, textAlign: 'center', flexShrink: 1 },
});
