import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Sesion } from '../core/sesion';

/**
 * Pantalla 13 · Tablero (provisional).
 *
 * Por ahora solo confirma que el administrador entró (RF-18). El tablero y la agenda
 * semanal se construyen en RF-19.
 */
@Component({
  selector: 'cw-tablero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Tablero</h1>
    <p>Hola, {{ sesion.usuario()?.nombre }}. Esta pantalla se construye en RF-19.</p>
  `,
  styles: `
    h1 {
      margin: 0 0 8px;
      font: var(--mat-sys-headline-medium);
      font-weight: 700;
    }
    p {
      margin: 0;
      color: var(--cw-texto-suave);
    }
  `,
})
export class Tablero {
  protected readonly sesion = inject(Sesion);
}
