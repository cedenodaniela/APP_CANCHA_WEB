/**
 * Configuración de desarrollo (`npm start`): el backend local de APP_CANCHA_BACKEND.
 * El backend acepta por CORS el origen http://localhost:4200 del servidor de desarrollo.
 */
export const environment = {
  apiUrl: 'http://localhost:8080/api/v1',
  /** Canal de tiempo real (RNF-14). */
  tiempoRealUrl: 'ws://localhost:8080/ws',
};
