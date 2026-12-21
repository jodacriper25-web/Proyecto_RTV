import Constants from 'expo-constants';

/**
 * URL inicial del backend: en desarrollo, Expo Go conoce la IP de la PC que sirve el bundle
 * (`hostUri`, p. ej. "192.168.1.5:8081"); el backend corre en esa misma PC, puerto 8000.
 */
export function urlBackendPorDefecto(): string {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:8000` : 'http://localhost:8000';
}
