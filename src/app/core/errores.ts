import { HttpErrorResponse } from '@angular/common/http';
import { ErrorApi } from './modelos';

export const SIN_CONEXION = 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
export const ERROR_INESPERADO = 'Ocurrió un error inesperado. Inténtalo de nuevo.';

/**
 * Texto que se muestra ante un error de la API.
 *
 * Siempre se prefiere el `mensaje` del cuerpo `{codigo, mensaje}` del backend; el panel solo
 * tiene textos de respaldo para cuando no hay respuesta o el cuerpo no tiene ese formato.
 */
export function mensajeDe(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return ERROR_INESPERADO;
  }
  if (error.status === 0) {
    return SIN_CONEXION;
  }
  const cuerpo = error.error as Partial<ErrorApi> | null;
  return typeof cuerpo?.mensaje === 'string' && cuerpo.mensaje.trim() ? cuerpo.mensaje : ERROR_INESPERADO;
}

/** Código del cuerpo `{codigo, mensaje}` del backend (por ejemplo `RESERVAS_ACTIVAS`), o `null`. */
export function codigoDe(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }
  const cuerpo = error.error as Partial<ErrorApi> | null;
  return typeof cuerpo?.codigo === 'string' ? cuerpo.codigo : null;
}

/**
 * En una descarga (`responseType: 'blob'`) el cuerpo del error también llega como `Blob`, así que
 * `mensajeDe` no puede leer el `{codigo, mensaje}`. Esto lo convierte de vuelta a JSON.
 */
export async function errorLegible(error: unknown): Promise<unknown> {
  if (!(error instanceof HttpErrorResponse) || !(error.error instanceof Blob)) {
    return error;
  }
  try {
    const cuerpo: unknown = JSON.parse(await error.error.text());
    return new HttpErrorResponse({
      error: cuerpo,
      headers: error.headers,
      status: error.status,
      statusText: error.statusText,
      url: error.url ?? undefined,
    });
  } catch {
    return error;
  }
}
