/**
 * Alias legibles del contrato de la API. `api.ts` se GENERA desde docs/api/openapi.json
 * (npm run gen:api); no editarlo a mano.
 */
import type { components } from './api';

type S = components['schemas'];

export type CompareRequest = S['CompareRequest'];
export type CompareResponse = S['CompareResponse'];
export type SimulacionCfg = S['SimulacionCfg'];
export type Llegadas = S['Llegadas'];
export type Tramo = S['Tramo'];
export type Vehiculos = S['Vehiculos'];
export type Abandono = S['Abandono'];
export type Escenario = S['Escenario'];
export type Estacion = S['Estacion'];
export type Pesos = S['Pesos'];

export type Distribucion = Estacion['servicio'];
export type DistSimple = Exclude<Distribucion, S['PorCombustible']>;
export type PorCombustible = S['PorCombustible'];

export type Estimado = S['Estimado'];
export type EscenarioRes = S['EscenarioRes'];
export type EstacionRes = S['EstacionRes'];
export type MetricasGlobales = S['MetricasGlobales'];
export type ComparacionRes = S['ComparacionRes'];
export type Meta = S['Meta'];
export type ValidationErrorItem = S['ValidationError'];

/**
 * Configuración COMPLETA con la que trabaja la app (la que devuelve /defaults). En el contrato de
 * entrada estos bloques son opcionales porque el servidor tiene valores por defecto; la app siempre
 * los envía explícitos.
 */
export type Config = Omit<CompareRequest, 'simulacion' | 'vehiculos' | 'abandono' | 'comparacion'> & {
  simulacion: Required<SimulacionCfg>;
  vehiculos: Required<Vehiculos>;
  abandono: Required<Abandono>;
  comparacion: { pesos: Required<Pesos> };
};
