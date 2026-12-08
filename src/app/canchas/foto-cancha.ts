import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { CanchasApi } from './canchas-api';
import { Cancha } from './modelos';

/**
 * Miniatura de la foto de una cancha. La foto pide sesión (RNF-03): se descarga con el token
 * y se muestra como `blob:`; si no tiene foto o no carga, se ve un ícono.
 */
@Component({
  selector: 'cw-foto-cancha',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (url(); as src) {
      <img [src]="src" [alt]="'Foto de ' + cancha().nombre" />
    } @else {
      <mat-icon aria-hidden="true">image</mat-icon>
    }
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      width: 72px;
      height: 48px;
      overflow: hidden;
      border-radius: 8px;
      background: var(--cw-celeste);
      color: var(--cw-negro-azulado);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export class FotoCancha {
  readonly cancha = input.required<Cancha>();

  private readonly api = inject(CanchasApi);
  protected readonly url = signal<string | null>(null);

  constructor() {
    effect((alLimpiar) => {
      const { id, fotoVersion } = this.cancha();
      if (fotoVersion == null) {
        this.url.set(null);
        return;
      }
      let enlace: string | null = null;
      const suscripcion = this.api.foto(id, fotoVersion).subscribe({
        next: (imagen) => {
          enlace = URL.createObjectURL(imagen);
          this.url.set(enlace);
        },
        error: () => this.url.set(null),
      });
      alLimpiar(() => {
        suscripcion.unsubscribe();
        if (enlace) {
          URL.revokeObjectURL(enlace);
        }
      });
    });
    inject(DestroyRef).onDestroy(() => this.url.set(null));
  }
}
