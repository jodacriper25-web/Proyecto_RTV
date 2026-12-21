/**
 * Tokens visuales. La paleta categórica de escenarios (4 primeras ranuras de la paleta de referencia)
 * fue validada para daltonismo (ΔE CVD peor par adyacente 11.8 ≥ 8). Naranja, aqua y amarillo
 * tienen contraste < 3:1 sobre blanco: por eso los valores siempre se muestran como texto
 * (etiquetas y tabla) y el color nunca es el único canal de identidad.
 */
export const color = {
  superficie: '#ffffff',
  plano: '#f4f5f7',
  tinta: '#191919',
  tinta2: '#666666',
  rejilla: '#e7e7e7',
  eje: '#c2c2c2',
  borde: 'rgba(11,11,11,0.10)',
  acento: '#1b64be',
  acentoSuave: '#e8f1fc',
  exito: '#006c10',
  exitoSuave: '#e7f5e9',
  error: '#b3261e',
  errorSuave: '#fdecea',
  aviso: '#8a5a00',
  avisoSuave: '#fff4dc',
  bloqueo: '#b9b9b9',
};

/** Color fijo por escenario (sigue a la entidad, nunca al ranking). */
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

export function colorEscenario(ids: string[], id: string): string {
  const i = ids.indexOf(id);
  return SERIES[(i < 0 ? 0 : i) % SERIES.length];
}

export const esp = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const radio = 12;
