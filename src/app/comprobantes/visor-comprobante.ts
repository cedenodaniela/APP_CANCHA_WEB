import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ComprobantesApi } from './comprobantes-api';

const ZOOM_MINIMO = 1;
const ZOOM_MAXIMO = 4;
const PASO_ZOOM = 0.5;

/** Estado de la imagen: el padre solo deja aprobar o rechazar cuando está `lista` (CU-22, 3b). */
export type EstadoImagen = 'cargando' | 'lista' | 'error';

/**
 * Comprobante ampliado y con zoom (RF-20). La imagen pide sesión: se descarga con el token y se
 * muestra como `blob:`. Si no carga, ofrece «Reintentar».
 */
@Component({
  selector: 'cw-visor-comprobante',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="herramientas">
      <span class="titulo">Comprobante</span>
      <button
        mat-icon-button
        type="button"
        matTooltip="Alejar"
        aria-label="Alejar"
        [disabled]="estado() !== 'lista' || zoom() <= minimo"
        (click)="cambiarZoom(-paso)"
      >
        <mat-icon aria-hidden="true">zoom_out</mat-icon>
      </button>
      <span class="nivel" aria-live="polite">{{ porcentaje() }}</span>
      <button
        mat-icon-button
        type="button"
        matTooltip="Acercar"
        aria-label="Acercar"
        [disabled]="estado() !== 'lista' || zoom() >= maximo"
        (click)="cambiarZoom(paso)"
        data-prueba="acercar"
      >
        <mat-icon aria-hidden="true">zoom_in</mat-icon>
      </button>
      <button
        mat-icon-button
        type="button"
        matTooltip="Tamaño original"
        aria-label="Volver al tamaño original"
        [disabled]="estado() !== 'lista' || zoom() === minimo"
        (click)="zoom.set(minimo)"
      >
        <mat-icon aria-hidden="true">fit_screen</mat-icon>
      </button>
    </div>

    <div class="lienzo">
      @switch (estado()) {
        @case ('cargando') {
          <div class="mensaje" role="status">
            <mat-spinner diameter="32" aria-hidden="true" />
            Cargando comprobante…
          </div>
        }
        @case ('error') {
          <div class="mensaje" role="alert">
            <mat-icon aria-hidden="true">broken_image</mat-icon>
            No se pudo cargar el comprobante.
            <button mat-stroked-button type="button" (click)="cargar()" data-prueba="reintentar-imagen">
              <mat-icon aria-hidden="true">refresh</mat-icon>
              Reintentar
            </button>
          </div>
        }
        @default {
          <img
            [src]="url()"
            [style.width.%]="zoom() * 100"
            alt="Comprobante de transferencia de la reserva {{ reservaId() }}"
            data-prueba="imagen-comprobante"
          />
        }
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      border: 1px solid var(--cw-borde);
      border-radius: 16px;
      background: var(--cw-superficie);
      overflow: hidden;
    }
    .herramientas {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px 4px 16px;
      border-bottom: 1px solid var(--cw-borde);
    }
    .titulo {
      flex: 1;
      font: var(--mat-sys-title-small);
      font-weight: 700;
    }
    .nivel {
      min-width: 48px;
      text-align: center;
      font: var(--mat-sys-label-large);
      color: var(--cw-texto-suave);
    }
    .lienzo {
      flex: 1;
      min-height: 320px;
      max-height: calc(100vh - 300px);
      overflow: auto;
      padding: 12px;
      background: var(--cw-fondo);
      text-align: center;
    }
    img {
      display: block;
      max-width: none;
      margin: 0 auto;
    }
    .mensaje {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      height: 100%;
      min-height: 320px;
      color: var(--cw-texto-suave);
    }
  `,
})
export class VisorComprobante {
  readonly reservaId = input.required<number>();
  /** Avisa al padre si la imagen está lista, cargando o con error. */
  readonly estadoCambio = output<EstadoImagen>();

  private readonly api = inject(ComprobantesApi);

  protected readonly minimo = ZOOM_MINIMO;
  protected readonly maximo = ZOOM_MAXIMO;
  protected readonly paso = PASO_ZOOM;
  protected readonly zoom = signal(ZOOM_MINIMO);
  protected readonly porcentaje = computed(() => `${Math.round(this.zoom() * 100)} %`);
  protected readonly estado = signal<EstadoImagen>('cargando');
  protected readonly url = signal<string | null>(null);
  private readonly intento = signal(0);

  constructor() {
    effect((alLimpiar) => {
      const id = this.reservaId();
      this.intento();
      this.zoom.set(ZOOM_MINIMO);
      this.cambiarEstado('cargando');
      let enlace: string | null = null;
      const suscripcion = this.api.imagen(id).subscribe({
        next: (imagen) => {
          enlace = URL.createObjectURL(imagen);
          this.url.set(enlace);
          this.cambiarEstado('lista');
        },
        error: () => this.cambiarEstado('error'),
      });
      alLimpiar(() => {
        suscripcion.unsubscribe();
        if (enlace) {
          URL.revokeObjectURL(enlace);
        }
      });
    });
  }

  protected cargar(): void {
    this.intento.update((n) => n + 1);
  }

  protected cambiarZoom(delta: number): void {
    this.zoom.update((z) => Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, z + delta)));
  }

  private cambiarEstado(estado: EstadoImagen): void {
    this.estado.set(estado);
    this.estadoCambio.emit(estado);
  }
}
