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

const MES_ANIO = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** «diciembre de 2026» a partir de una fecha «AAAA-MM-DD» del backend (mismo criterio que `fechaLegible`). */
export function mesYAnio(fecha: string): string {
  return MES_ANIO.format(new Date(`${fecha}T12:00:00Z`));
}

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

/** «AAAA-MM-DD» movida `dias` días en el calendario (aritmética de fechas, sin zona horaria). */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

const DIA_DE_SEMANA = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', weekday: 'short', day: 'numeric' });
const DIA_Y_MES = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', day: 'numeric', month: 'short' });

/** «lun 8» para el encabezado de una columna de la agenda. */
export function diaDeSemana(fecha: string): string {
  return DIA_DE_SEMANA.format(new Date(`${fecha}T12:00:00Z`)).replace(',', '');
}

/** «8 dic – 14 dic 2026» para el rango de una semana. */
export function rangoLegible(desde: string, hasta: string): string {
  const anio = hasta.slice(0, 4);
  return `${DIA_Y_MES.format(new Date(`${desde}T12:00:00Z`))} – ${DIA_Y_MES.format(new Date(`${hasta}T12:00:00Z`))} ${anio}`;
}
