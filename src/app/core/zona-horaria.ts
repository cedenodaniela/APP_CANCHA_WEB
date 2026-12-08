/** Zona horaria del complejo: todas las fechas del panel se muestran en ella (RNF-10). */
export const ZONA_COMPLEJO = 'America/Guayaquil';

const SOLO_FECHA = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_COMPLEJO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const FECHA_LARGA = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** «AAAA-MM-DD» de hoy en el complejo, sin importar la zona del navegador. */
export function hoyEnElComplejo(ahora: Date = new Date()): string {
  return SOLO_FECHA.format(ahora);
}

/**
 * «lun, 8 dic 2026» a partir de una fecha «AAAA-MM-DD» del backend.
 *
 * La fecha ya es del complejo, así que se interpreta a mediodía UTC y se formatea en UTC:
 * así ningún desfase de zona puede moverla al día anterior.
 */
export function fechaLegible(fecha: string): string {
  return FECHA_LARGA.format(new Date(`${fecha}T12:00:00Z`));
}

const FECHA_HORA = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_COMPLEJO,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** «8 dic, 15:42» a partir de un instante ISO-8601 del backend, en la hora del complejo. */
export function fechaHoraLegible(instante: string): string {
  return FECHA_HORA.format(new Date(instante));
}
