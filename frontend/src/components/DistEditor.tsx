import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { color, esp } from '../theme';
import type { DistSimple, Distribucion } from '../types/contract';
import { num } from '../utils/format';
import { CampoNumero, Chip, FilaChips } from './ui';

type Tipo = Distribucion['dist'];

const NOMBRES: Record<Tipo, string> = {
  exponencial: 'Exponencial',
  triangular: 'Triangular',
  lognormal: 'Lognormal',
  erlang: 'Erlang',
  uniforme: 'Uniforme',
  normal_trunc: 'Normal trunc.',
  determinista: 'Constante',
  por_combustible: 'Según combustible',
};

const r2 = (x: number) => Math.round(x * 100) / 100;

export function mediaDist(d: Distribucion, pDiesel = 0.3): number {
  switch (d.dist) {
    case 'exponencial':
    case 'lognormal':
    case 'erlang':
    case 'normal_trunc':
      return d.media;
    case 'triangular':
      return (d.min + d.moda + d.max) / 3;
    case 'uniforme':
      return (d.min + d.max) / 2;
    case 'determinista':
      return d.valor;
    case 'por_combustible':
      return (1 - pDiesel) * mediaDist(d.gasolina) + pDiesel * mediaDist(d.diesel);
  }
}

/** Nueva distribución del tipo pedido, con (aprox.) la misma media que la actual. */
function convertir(d: Distribucion, tipo: Tipo, pDiesel: number): Distribucion {
  const m = r2(mediaDist(d, pDiesel)) || 1;
  switch (tipo) {
    case 'exponencial': return { dist: tipo, media: m };
    case 'triangular': return { dist: tipo, min: r2(m * 0.6), moda: r2(m * 0.9), max: r2(m * 1.5) };
    case 'lognormal': return { dist: tipo, media: m, desv: r2(m * 0.25) };
    case 'erlang': return { dist: tipo, k: 3, media: m };
    case 'uniforme': return { dist: tipo, min: r2(m * 0.5), max: r2(m * 1.5) };
    case 'normal_trunc': return { dist: tipo, media: m, desv: r2(m * 0.25), min: 0 };
    case 'determinista': return { dist: tipo, valor: m };
    case 'por_combustible': {
      const base = (d.dist === 'por_combustible' ? d.gasolina : d) as DistSimple;
      return { dist: tipo, gasolina: base, diesel: convertir(base, base.dist, 0) as DistSimple };
    }
  }
}

export function DistEditor({
  valor, onCambio, permitirCombustible, pDiesel = 0.3, unidad = 'min',
}: {
  valor: Distribucion;
  onCambio: (d: Distribucion) => void;
  permitirCombustible?: boolean;
  pDiesel?: number;
  unidad?: string;
}) {
  const tipos = (Object.keys(NOMBRES) as Tipo[]).filter((t) => permitirCombustible || t !== 'por_combustible');
  const set = (cambios: Partial<Record<string, number>>) => onCambio({ ...valor, ...cambios } as Distribucion);
  const campo = (clave: string, etiqueta: string, v: number, extra: { min?: number; entero?: boolean; max?: number } = {}) => (
    <CampoNumero key={clave} etiqueta={etiqueta} valor={v} sufijo={extra.entero ? undefined : unidad}
      min={extra.min ?? 0} max={extra.max} entero={extra.entero} onCambio={(x) => set({ [clave]: x })} />
  );

  let campos: ReactNode = null;
  switch (valor.dist) {
    case 'exponencial':
      campos = campo('media', 'Media', valor.media);
      break;
    case 'triangular':
      campos = [campo('min', 'Mínimo', valor.min), campo('moda', 'Moda', valor.moda), campo('max', 'Máximo', valor.max)];
      break;
    case 'lognormal':
      campos = [campo('media', 'Media', valor.media), campo('desv', 'Desv. estándar', valor.desv)];
      break;
    case 'erlang':
      campos = [campo('k', 'Fases k', valor.k, { min: 1, max: 50, entero: true }), campo('media', 'Media', valor.media)];
      break;
    case 'uniforme':
      campos = [campo('min', 'Mínimo', valor.min), campo('max', 'Máximo', valor.max)];
      break;
    case 'normal_trunc':
      campos = [campo('media', 'Media', valor.media), campo('desv', 'Desv. estándar', valor.desv), campo('min', 'Corte inferior', valor.min ?? 0)];
      break;
    case 'determinista':
      campos = campo('valor', 'Valor', valor.valor);
      break;
    case 'por_combustible':
      campos = (
        <View style={{ flex: 1 }}>
          {(['gasolina', 'diesel'] as const).map((k) => (
            <View key={k} style={st.anidado}>
              <Text style={st.anidadoTitulo}>{k === 'gasolina' ? 'Gasolina' : 'Diésel'}</Text>
              <DistEditor valor={valor[k]} unidad={unidad}
                onCambio={(d) => onCambio({ ...valor, [k]: d as DistSimple })} />
            </View>
          ))}
        </View>
      );
      break;
  }

  return (
    <View>
      <FilaChips>
        {tipos.map((t) => (
          <Chip key={t} texto={NOMBRES[t]} activo={valor.dist === t}
            onPress={() => valor.dist !== t && onCambio(convertir(valor, t, pDiesel))} />
        ))}
      </FilaChips>
      <View style={st.campos}>{campos}</View>
      <Text style={st.media}>Media ≈ {num(mediaDist(valor, pDiesel), 2)} {unidad}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  campos: { flexDirection: 'row', flexWrap: 'wrap' },
  media: { fontSize: 12, color: color.tinta2, marginTop: 2 },
  anidado: { borderLeftWidth: 2, borderLeftColor: color.rejilla, paddingLeft: esp.m, marginBottom: esp.s },
  anidadoTitulo: { fontSize: 13, fontWeight: '600', color: color.tinta, marginBottom: 4 },
});
