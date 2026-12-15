/**
 * Pantalla del panel donde se atiende cada tipo de aviso (RF-16). Es navegación, no una regla: el tipo
 * llega resuelto del backend.
 */
const DESTINOS: Record<string, string> = {
  COMPROBANTE_POR_VERIFICAR: '/comprobantes',
  // Un cliente quiere cancelar una reserva en verificación (RN-11): hay que verificar su pago.
  ALERTA_CANCELACION: '/comprobantes',
  NUEVA_RESERVA: '/tablero',
  RESERVA_CANCELADA: '/tablero',
  RESERVA_POR_CERRAR: '/tablero',
};

/** Ruta del panel para el aviso; los tipos sin pantalla propia llevan a la bandeja. */
export function destinoDeAviso(tipo: string): string {
  return DESTINOS[tipo] ?? '/avisos';
}

/** Icono de cada tipo, siempre acompañado del texto del aviso. */
export function iconoDeAviso(tipo: string): string {
  switch (tipo) {
    case 'COMPROBANTE_POR_VERIFICAR':
      return 'receipt_long';
    case 'ALERTA_CANCELACION':
    case 'RESERVA_POR_CERRAR':
      return 'warning';
    case 'RESERVA_CANCELADA':
      return 'event_busy';
    case 'NUEVA_RESERVA':
      return 'event_available';
    default:
      return 'notifications';
  }
}
