import { inject, Injectable, signal } from '@angular/core';
import { AvisosApi } from './avisos-api';

/**
 * Cuántos avisos le faltan por leer al administrador, para la insignia de la campana (RF-16).
 * El número lo da el backend; el panel solo lo ajusta mientras llega la próxima consulta.
 */
@Injectable({ providedIn: 'root' })
export class AvisosEstado {
  private readonly api = inject(AvisosApi);

  readonly noLeidos = signal(0);

  /** Pide el número al backend. Si falla, se queda el que había: la insignia no es crítica. */
  refrescar(): void {
    this.api.noLeidos().subscribe({ next: (r) => this.noLeidos.set(r.noLeidos), error: () => undefined });
  }

  /** Llegó un aviso en vivo. */
  sumarUno(): void {
    this.noLeidos.update((n) => n + 1);
  }

  /** La bandeja trajo el número actualizado. */
  poner(noLeidos: number): void {
    this.noLeidos.set(noLeidos);
  }
}
