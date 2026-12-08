/**
 * Un comprobante por revisar (RF-09, RF-20). `total` y `montoEsperado` los calcula el backend:
 * el monto esperado es el total menos el saldo a favor usado (RF-11).
 */
export interface ComprobantePendiente {
  reservaId: number;
  cliente: string;
  telefono?: string | null;
  canchaId: number;
  cancha: string;
  fecha: string;
  inicio: string;
  fin: string;
  total: string;
  subidoEn?: string | null;
  /** El cliente quiso cancelar mientras esperaba (RN-11): el backend lo pone primero. */
  cancelacionSolicitada: boolean;
  montoEsperado?: string | null;
}

/** Filtros del historial, con el valor que espera `GET /comprobantes?estado=`. */
export type FiltroHistorial = 'TODOS' | 'APROBADOS' | 'RECHAZADOS';

/**
 * Un comprobante del historial. `resultado` falta si sigue por revisar; `revisadoEn` y
 * `revisadoPor` faltan en los revisados antes de que se guardara quién lo hizo.
 */
export interface ComprobanteHistorial {
  reservaId: number;
  cliente: string;
  telefono?: string | null;
  cancha: string;
  fecha: string;
  inicio: string;
  fin: string;
  total: string;
  montoEsperado?: string | null;
  estadoReserva: string;
  subidoEn?: string | null;
  resultado?: 'APROBADO' | 'RECHAZADO' | null;
  revisadoEn?: string | null;
  revisadoPor?: string | null;
  motivoRechazo?: string | null;
}

export interface PaginaComprobantes {
  comprobantes: ComprobanteHistorial[];
  pagina: number;
  tamano: number;
  total: number;
}

/** Estado en que quedó la reserva: `PAGADA` o `RECHAZADA`. */
export interface Verificacion {
  reservaId: number;
  estado: string;
}

/**
 * Códigos con los que el backend dice que el comprobante ya no está por revisar: otro
 * administrador o la app lo verificó antes. El panel muestra el mensaje y recarga (RF-20).
 */
export const CODIGOS_YA_VERIFICADO: readonly string[] = ['TRANSICION_INVALIDA', 'RESERVA_MODIFICADA'];
