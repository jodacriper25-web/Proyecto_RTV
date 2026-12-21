const nf = (dec: number) => new Intl.NumberFormat('es-EC', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export const num = (v: number, dec = 1) => nf(dec).format(v);
export const pct = (v: number, dec = 1) => `${nf(dec).format(v * 100)} %`;
export const min = (v: number, dec = 1) => `${nf(dec).format(v)} min`;

/** Minutos desde la apertura -> "HH:MM" del reloj. */
export function hora(apertura: string, tMin: number): string {
  const [h, m] = apertura.split(':').map(Number);
  const total = Math.round(h * 60 + m + tMin);
  const hh = Math.floor(total / 60) % 24;
  const mm = ((total % 60) + 60) % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Ticks "redondos" para un eje 0..max. */
export function ticksLimpios(max: number, objetivo = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const bruto = max / objetivo;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => p >= bruto) ?? 10 * mag;
  const n = Math.ceil(max / paso - 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => +(i * paso).toFixed(10));
}
