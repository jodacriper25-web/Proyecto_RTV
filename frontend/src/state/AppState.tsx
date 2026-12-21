import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { ApiError, api, normalizarUrl } from '../api/client';
import type { CompareResponse, Config } from '../types/contract';
import { urlBackendPorDefecto } from '../utils/defaultUrl';

const CLAVE = 'rtv-sim:v1';

export type Resultado = { req: Config; res: CompareResponse; fecha: string };

export type Ejecucion =
  | { estado: 'inactivo' }
  | { estado: 'ejecutando'; inicio: number }
  | { estado: 'error'; error: ApiError };

type Ctx = {
  listo: boolean;
  baseUrl: string;
  setBaseUrl: (u: string) => void;
  config: Config | null;
  /** Aplica un cambio sobre una copia de la configuración (se puede mutar `c` dentro). */
  editar: (cambio: (c: Config) => void) => void;
  cargandoDefaults: boolean;
  errorDefaults: ApiError | null;
  cargarDefaults: () => Promise<void>;
  ejecucion: Ejecucion;
  ejecutar: () => Promise<void>;
  cancelar: () => void;
  resultado: Resultado | null;
  /** true si la configuración cambió después de la última ejecución. */
  resultadoDesactualizado: boolean;
};

const AppCtx = createContext<Ctx | null>(null);

const clonar = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function aError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError('respuesta', e instanceof Error ? e.message : String(e));
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [listo, setListo] = useState(false);
  const [baseUrl, setBaseUrlState] = useState(urlBackendPorDefecto());
  const [config, setConfig] = useState<Config | null>(null);
  const [cargandoDefaults, setCargandoDefaults] = useState(false);
  const [errorDefaults, setErrorDefaults] = useState<ApiError | null>(null);
  const [ejecucion, setEjecucion] = useState<Ejecucion>({ estado: 'inactivo' });
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // --- acciones -----------------------------------------------------------------------------
  const setBaseUrl = useCallback((u: string) => setBaseUrlState(u), []);

  const cargarDesde = useCallback(async (url: string) => {
    setCargandoDefaults(true);
    setErrorDefaults(null);
    try {
      setConfig((await api.defaults(url)) as Config);
    } catch (e) {
      setErrorDefaults(aError(e));
    } finally {
      setCargandoDefaults(false);
    }
  }, []);

  const cargarDefaults = useCallback(() => cargarDesde(baseUrl), [cargarDesde, baseUrl]);

  // --- persistencia -------------------------------------------------------------------------
  // Al abrir: se recupera lo guardado; si no hay configuración (primera vez) se pide la del
  // backend, que es la fuente única de verdad de los valores por defecto.
  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((txt) => (txt ? JSON.parse(txt) : {}))
      .catch(() => ({}))
      .then((d: { baseUrl?: string; config?: Config; resultado?: Resultado }) => {
        if (d.baseUrl) setBaseUrlState(d.baseUrl);
        if (d.config) setConfig(d.config);
        if (d.resultado) setResultado(d.resultado);
        setListo(true);
        if (!d.config) void cargarDesde(d.baseUrl ?? urlBackendPorDefecto());
      });
  }, [cargarDesde]);

  useEffect(() => {
    if (!listo) return;
    AsyncStorage.setItem(CLAVE, JSON.stringify({ baseUrl, config, resultado })).catch(() => undefined);
  }, [listo, baseUrl, config, resultado]);

  const editar = useCallback((cambio: (c: Config) => void) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const c = clonar(prev);
      cambio(c);
      return c;
    });
  }, []);

  const ejecutar = useCallback(async () => {
    if (!config || ejecucion.estado === 'ejecutando') return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const req = clonar(config);
    setEjecucion({ estado: 'ejecutando', inicio: Date.now() });
    try {
      const res = await api.compare(normalizarUrl(baseUrl), req, ctrl.signal);
      setResultado({ req, res, fecha: new Date().toISOString() });
      setEjecucion({ estado: 'inactivo' });
      router.navigate('/resultados');
    } catch (e) {
      const err = aError(e);
      setEjecucion(err.tipo === 'cancelado' ? { estado: 'inactivo' } : { estado: 'error', error: err });
    } finally {
      abortRef.current = null;
    }
  }, [config, baseUrl, ejecucion.estado]);

  const cancelar = useCallback(() => abortRef.current?.abort(), []);

  const resultadoDesactualizado = useMemo(
    () => !!resultado && !!config && JSON.stringify(resultado.req) !== JSON.stringify(config),
    [resultado, config],
  );

  const valor: Ctx = {
    listo, baseUrl, setBaseUrl, config, editar, cargandoDefaults, errorDefaults, cargarDefaults,
    ejecucion, ejecutar, cancelar, resultado, resultadoDesactualizado,
  };
  return <AppCtx.Provider value={valor}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp debe usarse dentro de AppStateProvider');
  return c;
}
