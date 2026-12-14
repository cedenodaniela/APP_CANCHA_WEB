/** `GET /api/v1/tablero` (RF-19): todo llega calculado por el backend. */
export interface Tablero {
  fecha: string;
  reservasDelDia: number;
  ocupacion: { horasDisponibles: string; horasReservadas: string; porcentaje: string };
  comprobantesPorVerificar: number;
  /** `total` = transferencias aprobadas + efectivo registrado, sin saldo a favor aplicado. */
  cobrado: { transferencias: string; efectivo: string; total: string };
}

export type EstadoReserva =
  | 'PENDIENTE_COMPROBANTE'
  | 'EN_VERIFICACION'
  | 'CONFIRMADA'
  | 'POR_CERRAR'
  | 'PAGADA'
  | 'COMPLETADA'
  | 'NO_ASISTIO'
  | 'EXPIRADA'
  | 'RECHAZADA'
  | 'CANCELADA';

export type MetodoPago = 'TRANSFERENCIA' | 'EFECTIVO' | 'SALDO_FAVOR';

/** Texto y clase de color de cada estado: los mismos de la app Android, siempre con texto. */
export const ESTADO_RESERVA: Record<EstadoReserva, { texto: string; clase: string }> = {
  PENDIENTE_COMPROBANTE: { texto: 'Pendiente de comprobante', clase: 'reserva--pendiente' },
  EN_VERIFICACION: { texto: 'En verificación', clase: 'reserva--verificacion' },
  CONFIRMADA: { texto: 'Confirmada', clase: 'reserva--confirmada' },
  /** Efectivo que terminó sin pago ni inasistencia registrados (DERCAS 0.8): espera que el administrador la cierre. */
  POR_CERRAR: { texto: 'Por cerrar', clase: 'reserva--pendiente' },
  PAGADA: { texto: 'Pagada', clase: 'reserva--confirmada' },
  COMPLETADA: { texto: 'Completada', clase: 'reserva--cerrada' },
  NO_ASISTIO: { texto: 'No asistió', clase: 'reserva--alerta' },
  EXPIRADA: { texto: 'Expirada', clase: 'reserva--alerta' },
  RECHAZADA: { texto: 'Rechazada', clase: 'reserva--alerta' },
  CANCELADA: { texto: 'Cancelada', clase: 'reserva--cerrada' },
};

export const METODO_PAGO: Record<MetodoPago, string> = {
  TRANSFERENCIA: 'Transferencia',
  EFECTIVO: 'Efectivo',
  SALDO_FAVOR: 'Saldo a favor',
};

export interface DiaSemana {
  fecha: string;
  abierto: boolean;
  apertura: string | null;
  cierre: string | null;
}

export interface CanchaSemana {
  id: number;
  nombre: string;
  activa: boolean;
}

export interface ReservaSemana {
  id: number;
  canchaId: number;
  fecha: string;
  inicio: string;
  fin: string;
  estado: EstadoReserva;
  metodoPago: MetodoPago;
  total: string;
  montoAPagar: string;
  cliente: string;
  telefono: string | null;
  /** El backend dice si se puede cancelar ahora (RN-09, RN-11). */
  cancelable: boolean;
  /** Hay un comprobante de transferencia que se puede abrir (RF-20). */
  tieneComprobante: boolean;
  /** El backend dice si se puede registrar ahora el pago en efectivo: confirmada o por cerrar (RF-10). */
  cobrable: boolean;
  /** El backend dice si ya se puede marcar «No asistió»: desde la hora de inicio (RN-08, DERCAS 0.8). */
  inasistenciaMarcable: boolean;
}

export interface BloqueoSemana {
  id: number;
  /** `null` si es de todo el complejo. */
  canchaId: number | null;
  fecha: string;
  inicio: string;
  fin: string;
  motivo: string;
}

/** `GET /api/v1/agenda/semana`: de lunes a domingo. */
export interface AgendaSemanal {
  desde: string;
  hasta: string;
  /** Duración de un bloque de reserva (RN-01): la grilla usa este paso. */
  minutosBloque: number;
  dias: DiaSemana[];
  canchas: CanchaSemana[];
  reservas: ReservaSemana[];
  bloqueos: BloqueoSemana[];
}

/** «HH:mm» a minutos desde la medianoche, para ubicar un bloque en la grilla. */
export function aMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

/** Minutos a «HH:mm». */
export function aHora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
}
