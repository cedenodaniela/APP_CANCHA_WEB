import { sumarDias } from '../core/zona-horaria';

/** Horas y porcentaje (0–100, un decimal) tal como los calcula el backend. */
export interface Ocupacion {
  horasDisponibles: string;
  horasReservadas: string;
  porcentaje: string;
}

export interface OcupacionFranja {
  inicio: string;
  fin: string;
  ocupacion: Ocupacion;
}

/** `GET /api/v1/reportes` (RF-17): todo llega calculado; el panel solo lo muestra. */
export interface Reporte {
  desde: string;
  hasta: string;
  ocupacion: Ocupacion;
  porCancha: { id: number; nombre: string; ocupacion: Ocupacion; porFranja: OcupacionFranja[] }[];
  porFranja: OcupacionFranja[];
  /** `cobrado` = transferencias + efectivo; el saldo a favor aplicado va aparte. */
  ingresos: { transferencias: string; efectivo: string; cobrado: string; saldoAplicado: string };
  reservas: {
    pagadas: number;
    canceladas: number;
    saldoPorCancelaciones: string;
    expiradas: number;
    rechazadas: number;
    inasistencias: number;
  };
  porDia: { fecha: string; horasReservadas: string; cobrado: string }[];
  inasistentes: { clienteId: number; nombre: string; telefono: string | null; inasistencias: number }[];
}

/** RF-17: el reporte se filtra por semana o por mes. */
export type TipoPeriodo = 'semana' | 'mes';

export interface Periodo {
  tipo: TipoPeriodo;
  desde: string;
  hasta: string;
  /** El periodo incluye hoy: termina hoy, porque lo que falta del periodo todavía no pasó. */
  esActual: boolean;
}

/**
 * La semana (lunes a domingo) o el mes calendario que contiene `fecha`. Si contiene `hoy`, termina hoy,
 * igual que «Este mes» en la app. Es aritmética de calendario para armar el filtro, no una regla: los
 * números los calcula el backend.
 */
export function periodoDe(tipo: TipoPeriodo, fecha: string, hoy: string): Periodo {
  let desde: string;
  let hasta: string;
  if (tipo === 'semana') {
    const diaSemana = (new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7; // lunes = 0
    desde = sumarDias(fecha, -diaSemana);
    hasta = sumarDias(desde, 6);
  } else {
    desde = `${fecha.slice(0, 7)}-01`;
    const siguiente = new Date(`${desde}T12:00:00Z`);
    siguiente.setUTCMonth(siguiente.getUTCMonth() + 1);
    hasta = sumarDias(siguiente.toISOString().slice(0, 10), -1);
  }
  const esActual = desde <= hoy && hoy <= hasta;
  return { tipo, desde, hasta: esActual ? hoy : hasta, esActual };
}

/** El periodo anterior (`-1`) o el siguiente (`1`) del mismo tipo. */
export function moverPeriodo(periodo: Periodo, paso: -1 | 1, hoy: string): Periodo {
  if (periodo.tipo === 'semana') {
    return periodoDe('semana', sumarDias(periodo.desde, paso * 7), hoy);
  }
  const d = new Date(`${periodo.desde}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + paso);
  return periodoDe('mes', d.toISOString().slice(0, 10), hoy);
}

const MES = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** «diciembre de 2026». */
export function mesLegible(fecha: string): string {
  return MES.format(new Date(`${fecha}T12:00:00Z`));
}
