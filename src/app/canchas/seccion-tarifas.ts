import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { confirmar } from '../shared/dialogo-confirmacion';
import { CanchasApi } from './canchas-api';
import { DialogoTarifa } from './dialogo-tarifa';
import { DIAS, DiaSemana, NOMBRE_DIA, Tarifa } from './modelos';

/**
 * Pestaña «Tarifas» de la pantalla 15 (RF-21 con las reglas de RF-05). Cada hora reservada
 * cuesta la tarifa de su franja (RN-03); el panel solo muestra y envía, no calcula precios.
 */
@Component({
  selector: 'cw-seccion-tarifas',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTableModule, MatTooltipModule, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="acciones">
      <p>El precio de cada hora reservada es el de la tarifa de su franja.</p>
      <button mat-flat-button type="button" (click)="abrirFormulario()" data-prueba="nueva-tarifa">
        <mat-icon aria-hidden="true">add</mat-icon>
        Nueva tarifa
      </button>
    </div>

    @if (error(); as mensaje) {
      <cw-aviso [texto]="mensaje" />
    } @else if (exito(); as mensaje) {
      <cw-aviso tipo="exito" [texto]="mensaje" />
    }

    <div class="tarjeta">
      @if (cargando()) {
        <div class="cargando" role="status">
          <mat-spinner diameter="32" aria-hidden="true" />
          Cargando tarifas…
        </div>
      } @else if (tarifas().length === 0) {
        <div class="vacio">
          <mat-icon aria-hidden="true">sell</mat-icon>
          Todavía no hay tarifas. Sin tarifas no se puede reservar.
        </div>
      } @else {
        <table mat-table [dataSource]="tarifas()">
          <ng-container matColumnDef="dias">
            <th mat-header-cell *matHeaderCellDef>Días</th>
            <td mat-cell *matCellDef="let tarifa">{{ textoDias(tarifa.dias) }}</td>
          </ng-container>
          <ng-container matColumnDef="franja">
            <th mat-header-cell *matHeaderCellDef>Franja</th>
            <td mat-cell *matCellDef="let tarifa">{{ tarifa.inicio }} – {{ tarifa.fin }}</td>
          </ng-container>
          <ng-container matColumnDef="precio">
            <th mat-header-cell *matHeaderCellDef>Precio por hora</th>
            <td mat-cell *matCellDef="let tarifa"><strong>$ {{ tarifa.precioHora }}</strong></td>
          </ng-container>
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef><span class="cdk-visually-hidden">Acciones</span></th>
            <td mat-cell *matCellDef="let tarifa" class="celda-acciones">
              <button
                mat-icon-button
                type="button"
                matTooltip="Editar"
                aria-label="Editar tarifa"
                [disabled]="ocupada() === tarifa.id"
                (click)="abrirFormulario(tarifa)"
              >
                <mat-icon aria-hidden="true">edit</mat-icon>
              </button>
              <button
                mat-icon-button
                type="button"
                matTooltip="Eliminar"
                aria-label="Eliminar tarifa"
                [disabled]="ocupada() === tarifa.id"
                (click)="eliminar(tarifa)"
                [attr.data-prueba]="'eliminar-tarifa-' + tarifa.id"
              >
                <mat-icon aria-hidden="true">delete</mat-icon>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columnas; sticky: true"></tr>
          <tr mat-row *matRowDef="let fila; columns: columnas"></tr>
        </table>
      }
    </div>
  `,
  styleUrl: '../shared/estilos-seccion.scss',
})
export class SeccionTarifas implements OnInit {
  private readonly api = inject(CanchasApi);
  private readonly dialogo = inject(MatDialog);

  protected readonly columnas = ['dias', 'franja', 'precio', 'acciones'];
  protected readonly tarifas = signal<Tarifa[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);
  protected readonly ocupada = signal<number | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  /** «Lunes a viernes», «Todos los días» o la lista de días. */
  protected textoDias(dias: DiaSemana[]): string {
    return describirDias(dias);
  }

  protected abrirFormulario(tarifa: Tarifa | null = null): void {
    this.dialogo
      .open(DialogoTarifa, { data: tarifa, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((guardada: Tarifa | undefined) => {
        if (guardada) {
          this.error.set(null);
          this.exito.set(tarifa ? 'Se guardaron los cambios de la tarifa.' : 'Se creó la tarifa.');
          this.cargar();
        }
      });
  }

  protected eliminar(tarifa: Tarifa): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar tarifa',
      mensaje: `Se eliminará la tarifa de ${describirDias(tarifa.dias).toLowerCase()}, de ${tarifa.inicio} a ${tarifa.fin}. Las reservas ya hechas conservan su precio.`,
      confirmar: 'Eliminar',
      destructiva: true,
    }).subscribe((si) => {
      if (!si) {
        return;
      }
      this.ocupada.set(tarifa.id);
      this.api.eliminarTarifa(tarifa.id).subscribe({
        next: () => {
          this.ocupada.set(null);
          this.tarifas.update((lista) => lista.filter((t) => t.id !== tarifa.id));
          this.error.set(null);
          this.exito.set('Se eliminó la tarifa.');
        },
        error: (error: unknown) => {
          this.ocupada.set(null);
          this.exito.set(null);
          this.error.set(mensajeDe(error));
        },
      });
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.api.tarifas().subscribe({
      next: (tarifas) => {
        this.tarifas.set(tarifas);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}

/** Texto legible de un conjunto de días, en el orden de la semana. */
export function describirDias(dias: DiaSemana[]): string {
  const orden = DIAS.filter((d) => dias.includes(d));
  if (orden.length === 7) {
    return 'Todos los días';
  }
  const indices = orden.map((d) => DIAS.indexOf(d));
  const seguidos = indices.every((i, k) => k === 0 || i === indices[k - 1] + 1);
  if (seguidos && orden.length >= 3) {
    return `${NOMBRE_DIA[orden[0]]} a ${NOMBRE_DIA[orden[orden.length - 1]].toLowerCase()}`;
  }
  return orden.map((d, k) => (k === 0 ? NOMBRE_DIA[d] : NOMBRE_DIA[d].toLowerCase())).join(', ');
}
