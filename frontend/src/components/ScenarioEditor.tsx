import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { color, esp } from '../theme';
import type { Escenario } from '../types/contract';
import { num } from '../utils/format';
import { DistEditor, mediaDist } from './DistEditor';
import { Card, Stepper, s as ui } from './ui';

/** Editor de un escenario: nombre, descripción y, por estación, servidores, buffer y tiempo de servicio. */
export function ScenarioEditor({
  escenario, colorSerie, pDiesel, lambdaMediaH, onCambio,
}: {
  escenario: Escenario;
  colorSerie: string;
  pDiesel: number;
  /** Tasa media de llegadas (veh/h), para mostrar la carga ρ de cada estación. */
  lambdaMediaH: number;
  onCambio: (cambio: (e: Escenario) => void) => void;
}) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const servidores = escenario.estaciones.reduce((a, e) => a + e.servidores, 0);

  return (
    <Card>
      <View style={st.cabecera}>
        <View style={[st.marca, { backgroundColor: colorSerie }]} />
        <Text style={st.id}>Escenario {escenario.id}</Text>
        <Text style={st.servidores}>{servidores} servidores</Text>
      </View>
      <Text style={ui.etiqueta}>Nombre</Text>
      <TextInput
        value={escenario.nombre}
        onChangeText={(t) => onCambio((e) => { e.nombre = t; })}
        maxLength={60}
        style={[ui.input, { marginBottom: esp.s }, !escenario.nombre.trim() && { borderColor: color.error }]}
        accessibilityLabel={`Nombre del escenario ${escenario.id}`}
      />
      <Text style={ui.etiqueta}>Descripción</Text>
      <TextInput
        value={escenario.descripcion ?? ''}
        onChangeText={(t) => onCambio((e) => { e.descripcion = t || null; })}
        maxLength={300}
        multiline
        style={[ui.input, { marginBottom: esp.m, minHeight: 44 }]}
        accessibilityLabel={`Descripción del escenario ${escenario.id}`}
      />

      {escenario.estaciones.map((est, j) => {
        const rho = (lambdaMediaH / 60) * mediaDist(est.servicio, pDiesel) / est.servidores;
        const expandida = abierta === est.id;
        return (
          <View key={est.id} style={st.estacion}>
            <View style={st.estFila}>
              <Text style={st.estNombre}>{est.nombre ?? est.id}</Text>
              <Text style={[st.rho, rho >= 1 && { color: color.error, fontWeight: '700' }]}>
                ρ ≈ {num(rho, 2)}{rho >= 1 ? ' (inestable en promedio)' : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Stepper etiqueta="Servidores" valor={est.servidores} min={1} max={20}
                onCambio={(v) => onCambio((e) => { e.estaciones[j].servidores = v ?? 1; })} />
              {j > 0 || est.buffer !== null ? (
                <Stepper etiqueta="Espacios de espera" valor={est.buffer ?? null} min={0} max={200} permiteInfinito
                  onCambio={(v) => onCambio((e) => { e.estaciones[j].buffer = v; })} />
              ) : (
                <View style={ui.campo}>
                  <Text style={ui.etiqueta}>Espacios de espera</Text>
                  <Text style={st.calle}>∞ (fila en la calle)</Text>
                </View>
              )}
            </View>
            <Pressable onPress={() => setAbierta(expandida ? null : est.id)} style={st.expandir} hitSlop={6}
              accessibilityRole="button" accessibilityState={{ expanded: expandida }}>
              <Text style={st.expandirTxt}>
                Tiempo de servicio · media {num(mediaDist(est.servicio, pDiesel), 2)} min
              </Text>
              <Ionicons name={expandida ? 'chevron-up' : 'chevron-down'} size={18} color={color.acento} />
            </Pressable>
            {expandida ? (
              <DistEditor valor={est.servicio} pDiesel={pDiesel} permitirCombustible
                onCambio={(d) => onCambio((e) => { e.estaciones[j].servicio = d; })} />
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const st = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: esp.s, marginBottom: esp.m },
  marca: { width: 14, height: 14, borderRadius: 4 },
  id: { fontSize: 17, fontWeight: '700', color: color.tinta, flex: 1 },
  servidores: { fontSize: 13, color: color.tinta2 },
  estacion: { borderTopWidth: 1, borderTopColor: color.rejilla, paddingTop: esp.m, marginTop: esp.xs, marginBottom: esp.s },
  estFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: esp.s },
  estNombre: { fontSize: 15, fontWeight: '600', color: color.tinta },
  rho: { fontSize: 12, color: color.tinta2 },
  calle: { fontSize: 14, color: color.tinta2, paddingVertical: 8 },
  expandir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  expandirTxt: { fontSize: 13, color: color.acento, fontWeight: '500' },
});
