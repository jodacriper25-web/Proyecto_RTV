import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { color, colorEscenario, esp, radio } from '../../theme';
import type { CompareResponse } from '../../types/contract';
import { num } from '../../utils/format';
import { Aviso } from '../ui';

/**
 * Sección destacada: ganador y justificación. TODO el contenido proviene de la respuesta de la API
 * (`comparacion.mejor`, `justificacion`, `ranking`); aquí solo se le da formato.
 */
export function Recomendacion({ res }: { res: CompareResponse }) {
  const { comparacion: c } = res;
  const ids = res.escenarios.map((e) => e.id);
  const ganador = res.escenarios.find((e) => e.id === c.mejor);
  const lineas = c.justificacion.split('\n').filter(Boolean);
  const avisos = lineas.filter((l) => /^(Atención|Advertencia):/.test(l));
  const cuerpo = lineas.filter((l) => !avisos.includes(l));

  return (
    <View style={st.caja} accessibilityRole="summary">
      <View style={st.eyebrow}>
        <Ionicons name="trophy" size={16} color={color.acento} />
        <Text style={st.eyebrowTxt}>RECOMENDACIÓN AUTOMÁTICA</Text>
      </View>
      <Text style={st.pregunta}>¿Qué escenario tiene el mejor desempeño y por qué?</Text>
      <View style={st.ganador}>
        <View style={[st.marca, { backgroundColor: colorEscenario(ids, c.mejor) }]} />
        <Text style={st.ganadorTxt}>{c.mejor} · {ganador?.nombre}</Text>
      </View>
      {ganador?.descripcion ? <Text style={st.desc}>{ganador.descripcion}</Text> : null}
      {c.empate_resuelto_por_recursos ? (
        <Text style={st.etiquetaEmpate}>Elegido por usar menos recursos sin diferencia significativa</Text>
      ) : null}

      <View style={{ marginTop: esp.m, gap: 6 }}>
        {cuerpo.map((l, i) => {
          if (l.startsWith('•')) return <Text key={i} style={st.vineta}>{l}</Text>;
          const m = l.match(/^(Por qué:|Frente a [^:]+:)(.*)$/);
          return m ? (
            <Text key={i} style={st.parrafo}><Text style={{ fontWeight: '700' }}>{m[1]}</Text>{m[2]}</Text>
          ) : (
            <Text key={i} style={st.parrafo}>{l}</Text>
          );
        })}
      </View>
      {avisos.map((a, i) => (
        <View key={i} style={{ marginTop: esp.m }}><Aviso tipo="aviso" titulo={a} /></View>
      ))}

      <Text style={st.subtitulo}>Ranking por puntaje compuesto (0 = mejor en todo)</Text>
      {c.ranking.map((r, i) => (
        <View key={r.id} style={st.filaRank}>
          <Text style={st.pos}>{i + 1}.</Text>
          <View style={[st.marcaPeq, { backgroundColor: colorEscenario(ids, r.id) }]} />
          <Text style={[st.rankTxt, r.id === c.mejor && { fontWeight: '700' }]} numberOfLines={1}>{r.id} · {r.nombre}</Text>
          <Text style={st.rankNum}>{num(r.puntaje, 3)} · {r.servidores_totales} serv.</Text>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  caja: {
    backgroundColor: color.acentoSuave, borderRadius: radio, padding: esp.l, marginBottom: esp.m,
    borderLeftWidth: 5, borderLeftColor: color.acento,
  },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrowTxt: { fontSize: 12, fontWeight: '700', color: color.acento, letterSpacing: 0.6 },
  pregunta: { fontSize: 13, color: color.tinta2, marginTop: 4 },
  ganador: { flexDirection: 'row', alignItems: 'center', gap: esp.s, marginTop: esp.s },
  marca: { width: 18, height: 18, borderRadius: 5 },
  ganadorTxt: { fontSize: 22, fontWeight: '800', color: color.tinta, flexShrink: 1 },
  desc: { fontSize: 13, color: color.tinta2, marginTop: 2 },
  etiquetaEmpate: { fontSize: 12, color: color.aviso, marginTop: 4, fontWeight: '600' },
  parrafo: { fontSize: 14, color: color.tinta, lineHeight: 20 },
  vineta: { fontSize: 13, color: color.tinta, lineHeight: 19, paddingLeft: esp.s },
  subtitulo: { fontSize: 13, fontWeight: '700', color: color.tinta, marginTop: esp.l, marginBottom: esp.xs },
  filaRank: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3 },
  pos: { width: 20, fontSize: 13, color: color.tinta2 },
  marcaPeq: { width: 10, height: 10, borderRadius: 3 },
  rankTxt: { flex: 1, fontSize: 13, color: color.tinta },
  rankNum: { fontSize: 13, color: color.tinta2, fontVariant: ['tabular-nums'] },
});
