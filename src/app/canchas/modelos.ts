/** Una cancha, tal como la envía `/api/v1/canchas` (RF-04). `fotoVersion` es `null` si no tiene foto. */
export interface Cancha {
  id: number;
  nombre: string;
  tipoCesped: string;
  anchoMetros: number;
  largoMetros: number;
  activa: boolean;
  fotoVersion?: number | null;
}

/** Alta y edición de una cancha. Un número vacío se envía como `null` y el backend explica qué falta. */
export interface SolicitudCancha {
  nombre: string;
  tipoCesped: string;
  anchoMetros: number | null;
  largoMetros: number | null;
}

/** Días de la semana tal como los espera el backend. */
export type DiaSemana = 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES' | 'SABADO' | 'DOMINGO';

export const DIAS: readonly DiaSemana[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'];

export const NOMBRE_DIA: Record<DiaSemana, string> = {
  LUNES: 'Lunes',
  MARTES: 'Martes',
  MIERCOLES: 'Miércoles',
  JUEVES: 'Jueves',
  VIERNES: 'Viernes',
  SABADO: 'Sábado',
  DOMINGO: 'Domingo',
};

/** Horas en punto de 00:00 a 24:00: las reservas van en bloques de 1 hora (RN-01). */
export const HORAS: readonly string[] = Array.from({ length: 25 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

/** Un día del horario (RF-05). Las horas son «HH:mm» y el cierre puede ser «24:00». */
export interface DiaHorario {
  dia: DiaSemana;
  abierto: boolean;
  apertura?: string | null;
  cierre?: string | null;
}

export interface Horario {
  dias: DiaHorario[];
}

/** Una tarifa (RF-05). `precioHora` llega como texto con 2 decimales («25.00»). */
export interface Tarifa {
  id: number;
  dias: DiaSemana[];
  inicio: string;
  fin: string;
  precioHora: string;
}

/** Alta y edición de una tarifa. El precio va como texto para no perder decimales. */
export interface SolicitudTarifa {
  dias: DiaSemana[];
  inicio: string;
  fin: string;
  precioHora: string | null;
}

/** Un bloqueo (RF-05). `canchaId` es `null` si bloquea todo el complejo; `fecha` es «AAAA-MM-DD». */
export interface Bloqueo {
  id: number;
  canchaId?: number | null;
  fecha: string;
  inicio: string;
  fin: string;
  motivo: string;
}

/** `confirmar` va en `true` después de que el administrador vio que hay reservas activas. */
export interface SolicitudBloqueo {
  canchaId: number | null;
  fecha: string | null;
  inicio: string;
  fin: string;
  motivo: string;
  confirmar: boolean;
}

/** Código con el que el backend pide confirmar porque hay reservas activas (RF-04, RF-05). */
export const RESERVAS_ACTIVAS = 'RESERVAS_ACTIVAS';
