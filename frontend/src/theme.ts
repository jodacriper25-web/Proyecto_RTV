import type { ViewStyle } from 'react-native';

/**
 * Tokens visuales. La paleta categórica de escenarios (4 primeras ranuras de la paleta de referencia)
 * fue validada para daltonismo (ΔE CVD peor par adyacente 11.8 ≥ 8). Naranja, aqua y amarillo
 * tienen contraste < 3:1 sobre blanco: por eso los valores siempre se muestran como texto
 * (etiquetas y tabla) y el color nunca es el único canal de identidad.
 *
 * Los textos de estado (acento, éxito, aviso, error) tienen contraste ≥ 4.5:1 sobre su fondo suave.
 */
export const color = {
  superficie: '#ffffff',
  superficieAlt: '#f8f9fb',
  plano: '#f2f4f7',
  tinta: '#191919',
  tinta2: '#5c6068',
  tintaDeshabilitada: '#8b9098',
  rejilla: '#e7e7e7',
  eje: '#c2c2c2',
  borde: 'rgba(16,24,40,0.10)',
  bordeCampo: '#8c9199',
  deshabilitado: '#e8eaee',
  acento: '#1b64be',
  acentoPresionado: '#154f97',
  acentoSuave: '#e8f1fc',
  acentoBorde: '#b8d2f2',
  exito: '#006c10',
  exitoSuave: '#eaf6ec',
  exitoBorde: '#a6d6ae',
  error: '#b3261e',
  errorSuave: '#fdecea',
  errorBorde: '#f0b3ad',
  aviso: '#8a5a00',
  avisoSuave: '#fff5de',
  avisoBorde: '#efcf86',
  bloqueo: '#b9b9b9',
};

/** Color fijo por escenario (sigue a la entidad, nunca al ranking). No cambiar: paleta validada. */
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

export function colorEscenario(ids: string[], id: string): string {
  const i = ids.indexOf(id);
  return SERIES[(i < 0 ? 0 : i) % SERIES.length];
}

export const esp = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };

/** Radio por defecto de tarjetas y cajas. */
export const radio = 14;
export const radios = { s: 8, m: 10, l: radio, pill: 999 };

/** Sombras suaves (boxShadow funciona en web y en la nueva arquitectura de React Native). */
export const sombra: Record<'tarjeta' | 'elevada' | 'barraInferior', ViewStyle> = {
  tarjeta: { boxShadow: '0px 1px 2px rgba(16,24,40,0.05), 0px 1px 6px rgba(16,24,40,0.05)' },
  elevada: { boxShadow: '0px 2px 4px rgba(16,24,40,0.06), 0px 6px 16px rgba(16,24,40,0.08)' },
  barraInferior: { boxShadow: '0px -2px 10px rgba(16,24,40,0.08)' },
};

/** Escala tipográfica. */
export const tipo = { titulo: 20, seccion: 17, cuerpo: 15, pequeno: 13, mini: 12, micro: 11 };
