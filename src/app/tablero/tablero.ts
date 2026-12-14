import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { mensajeDe } from '../core/errores';
import { TiempoReal } from '../core/tiempo-real';
import { Sesion } from '../core/sesion';
import { fechaLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { AgendaSemanal } from './agenda-semanal';
import { Tablero as DatosTablero } from './modelos';
import { TableroApi } from './tablero-api';

/**
 * Pantalla 13 · Tablero y agenda semanal (RF-19, CU-21).
 *
 * Arriba, los cuatro indicadores de hoy tal como los calcula el backend: reservas, ocupación,
 * comprobantes por verificar y cobrado del día. Abajo, la agenda de la semana. Los ingresos
 * completos, con el saldo a favor aplicado, están en los reportes (RF-17).
 */
@Component({
  selector: 'cw-tablero',
  imports: [MatIconModule, MatProgressSpinnerModule, RouterLink, Aviso, AgendaSemanal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tablero.html',
  styleUrl: './tablero.scss',
})
export class Tablero implements OnInit {
  private readonly api = inject(TableroApi);
  protected readonly sesion = inject(Sesion);

  protected readonly datos = signal<DatosTablero | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly fecha = fechaLegible;

  constructor() {
    // RNF-14: un cambio de reserva o comprobante actualiza los indicadores sin recargar.
    inject(TiempoReal).cambios.pipe(takeUntilDestroyed()).subscribe(() => this.cargar());
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.api.tablero().subscribe({
      next: (datos) => {
        this.datos.set(datos);
        this.error.set(null);
      },
      error: (error: unknown) => this.error.set(mensajeDe(error)),
    });
  }
}
