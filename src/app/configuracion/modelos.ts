/** Datos generales del complejo (RF-03). */
export interface Complejo {
  nombre: string;
  direccion: string;
  telefono: string;
}

export type TipoCuenta = 'AHORROS' | 'CORRIENTE';

export const TIPOS_CUENTA: readonly { valor: TipoCuenta; texto: string }[] = [
  { valor: 'AHORROS', texto: 'Ahorros' },
  { valor: 'CORRIENTE', texto: 'Corriente' },
];

/** Cuenta a la que transfiere el cliente (RF-08). */
export interface DatosBancarios {
  banco: string;
  tipoCuenta: TipoCuenta;
  numeroCuenta: string;
  titular: string;
}

/** Parámetros de las reglas de reserva: RN-02, RN-05, RN-07, RN-08 y RN-09. */
export interface Politica {
  minutosExpiracion: number | null;
  horasPlazoCancelacion: number | null;
  maxReservasEfectivo: number | null;
  diasAnticipacion: number | null;
  limitarTrasInasistencia: boolean;
}

/** `GET` y `PUT /api/v1/configuracion`. */
export interface Configuracion {
  complejo: Complejo;
  datosBancarios: DatosBancarios;
  politica: Politica;
  actualizadaEn?: string;
}

/** Estado de una cuenta de administrador, resuelto por el backend (RF-22). */
export type EstadoCuenta = 'ACTIVA' | 'INVITADA' | 'INACTIVA';

/** Una cuenta de administrador. Nunca trae la contraseña. */
export interface Administrador {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  estado: EstadoCuenta;
  /** Cuándo vence la invitación de una cuenta invitada; `null` si no aplica o ya venció. */
  invitacionVenceEn: string | null;
  /** La cuenta está invitada y su enlace ya no sirve: hay que reenviarlo. */
  invitacionVencida: boolean;
  /** Es la cuenta de la sesión: no se ofrece desactivarla. */
  cuentaPropia: boolean;
}

export interface SolicitudInvitacion {
  nombre: string;
  apellido: string;
  email: string;
}

/** Respuesta de invitar y de reenviar: la cuenta y el texto para mostrar. */
export interface RespuestaInvitacion {
  administrador: Administrador;
  correoEnviado: boolean;
  mensaje: string;
}
