import type { CompareRequest, CompareResponse, ValidationErrorItem } from '../types/contract';

export type TipoError = 'red' | 'tiempo' | 'validacion' | 'servidor' | 'cancelado' | 'respuesta';

export class ApiError extends Error {
  constructor(
    public tipo: TipoError,
    message: string,
    public detalles: string[] = [],
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 120_000;

export function normalizarUrl(url: string): string {
  let u = url.trim().replace(/\/+$/, '');
  if (u && !/^https?:\/\//i.test(u)) u = `http://${u}`;
  return u;
}

/** Convierte un `loc` de FastAPI (["body","escenarios",0,"estaciones",1,"servicio","triangular","moda"]) en texto. */
function rutaLegible(loc: (string | number)[], req?: CompareRequest): string {
  const partes: string[] = [];
  for (let i = 0; i < loc.length; i++) {
    const p = loc[i];
    if (p === 'body') continue;
    if (p === 'escenarios' && typeof loc[i + 1] === 'number') {
      const esc = req?.escenarios[loc[i + 1] as number];
      partes.push(`Escenario ${esc ? `${esc.id} (${esc.nombre})` : loc[i + 1]}`);
      i++;
      if (loc[i + 1] === 'estaciones' && typeof loc[i + 2] === 'number') {
        const est = esc?.estaciones[loc[i + 2] as number];
        partes.push(est ? (est.nombre ?? est.id) : `estación ${loc[i + 2]}`);
        i += 2;
      }
      continue;
    }
    partes.push(String(p));
  }
  return partes.join(' › ');
}

async function pedir<T>(url: string, init: RequestInit, signal?: AbortSignal, req?: CompareRequest): Promise<T> {
  const ctrl = new AbortController();
  let porTiempo = false;
  const timer = setTimeout(() => {
    porTiempo = true;
    ctrl.abort();
  }, TIMEOUT_MS);
  const cancelar = () => ctrl.abort();
  signal?.addEventListener('abort', cancelar);

  let resp: Response;
  try {
    resp = await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    if (porTiempo) throw new ApiError('tiempo', `El servidor no respondió en ${TIMEOUT_MS / 1000} s.`);
    if (signal?.aborted) throw new ApiError('cancelado', 'Simulación cancelada.');
    throw new ApiError('red', 'No se pudo conectar con el backend.', [
      `URL: ${url}`,
      'Verifica que el backend esté corriendo con --host 0.0.0.0.',
      'El celular y la PC deben estar en la misma red Wi-Fi.',
      'Revisa que el firewall de Windows permita Python en redes privadas.',
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancelar);
  }

  let cuerpo: unknown = null;
  try {
    cuerpo = await resp.json();
  } catch {
    if (resp.ok) throw new ApiError('respuesta', 'La respuesta del servidor no es JSON válido.');
  }

  if (resp.status === 422) {
    const items = ((cuerpo as { detail?: ValidationErrorItem[] })?.detail ?? []) as ValidationErrorItem[];
    throw new ApiError(
      'validacion',
      'Hay parámetros inválidos. Corrígelos y vuelve a ejecutar.',
      items.map((d) => `${rutaLegible(d.loc as (string | number)[], req)}: ${d.msg.replace(/^Value error, /, '')}`),
    );
  }
  if (!resp.ok) {
    throw new ApiError('servidor', `Error del servidor (HTTP ${resp.status}).`, [
      typeof cuerpo === 'object' && cuerpo && 'detail' in cuerpo ? String((cuerpo as { detail: unknown }).detail) : '',
    ].filter(Boolean));
  }
  return cuerpo as T;
}

export const api = {
  health: (base: string, signal?: AbortSignal) =>
    pedir<{ estado: string; version_api: string }>(`${normalizarUrl(base)}/api/v1/health`, { method: 'GET' }, signal),

  defaults: (base: string, signal?: AbortSignal) =>
    pedir<CompareRequest>(`${normalizarUrl(base)}/api/v1/defaults`, { method: 'GET' }, signal),

  compare: (base: string, req: CompareRequest, signal?: AbortSignal) =>
    pedir<CompareResponse>(
      `${normalizarUrl(base)}/api/v1/compare`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req) },
      signal,
      req,
    ),
};
