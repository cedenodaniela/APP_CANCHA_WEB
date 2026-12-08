import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { codigoDe, mensajeDe } from '../core/errores';
import { hoyEnElComplejo } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { confirmar } from '../shared/dialogo-confirmacion';
import { CanchasApi } from './canchas-api';
import { Bloqueo, Cancha, HORAS, RESERVAS_ACTIVAS } from './modelos';

/** Valor de la opción «Todo el complejo»: Material no muestra `null` como opción elegida. */
const TODO_EL_COMPLEJO = 0;

/**
 * Nuevo bloqueo de horario (RF-05): una fecha, un rango de horas, una cancha o todo el
 * complejo, y el motivo.
 *
 * Criterio de RF-21: si el bloqueo cae sobre reservas activas, el panel avisa **antes** de
 * guardarlo. El backend responde `RESERVAS_ACTIVAS` con cuántas son, se muestra ese mensaje y
 * solo si el administrador confirma se vuelve a enviar con `confirmar`.
 */
@Component({
  selector: 'cw-dialogo-bloqueo',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Nuevo bloqueo</h2>
    <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="campos">
        @if (error(); as mensaje) {
          <cw-aviso [texto]="mensaje" />
        }
        <div class="fila fila--dos">
          <mat-form-field appearance="outline">
            <mat-label>Cancha</mat-label>
            <mat-select formControlName="canchaId">
              <mat-option [value]="todoElComplejo">Todo el complejo</mat-option>
              @for (cancha of canchas; track cancha.id) {
                <mat-option [value]="cancha.id">{{ cancha.nombre }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Fecha</mat-label>
            <input matInput type="date" formControlName="fecha" [min]="hoy" data-prueba="fecha" />
          </mat-form-field>
        </div>
        <div class="fila fila--dos">
          <mat-form-field appearance="outline">
            <mat-label>Desde</mat-label>
            <mat-select formControlName="inicio">
              @for (hora of horas; track hora) {
                <mat-option [value]="hora">{{ hora }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Hasta</mat-label>
            <mat-select formControlName="fin">
              @for (hora of horas; track hora) {
                <mat-option [value]="hora">{{ hora }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>Motivo</mat-label>
          <input matInput formControlName="motivo" maxlength="200" placeholder="Mantenimiento del césped" data-prueba="motivo" />
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close [disabled]="guardando()">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()" data-prueba="guardar-bloqueo">
          @if (guardando()) {
            <mat-spinner diameter="18" aria-hidden="true" />
          }
          Bloquear horario
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 480px;
    }
    .fila--dos {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    cw-aviso {
      margin-bottom: 12px;
    }
    mat-spinner {
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
      --mat-progress-spinner-active-indicator-color: currentColor;
    }
  `,
})
export class DialogoBloqueo {
  protected readonly canchas = inject<Cancha[]>(MAT_DIALOG_DATA);
  private readonly api = inject(CanchasApi);
  private readonly dialogo = inject(MatDialog);
  private readonly ref = inject(MatDialogRef<DialogoBloqueo, Bloqueo>);

  protected readonly horas = HORAS;
  protected readonly todoElComplejo = TODO_EL_COMPLEJO;
  /** Hoy en el complejo, no en la zona del navegador (RNF-10). */
  protected readonly hoy = hoyEnElComplejo();

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    canchaId: TODO_EL_COMPLEJO,
    fecha: this.hoy,
    inicio: '10:00',
    fin: '12:00',
    motivo: '',
  });

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected guardar(): void {
    this.enviar(false);
  }

  private enviar(confirmado: boolean): void {
    if (this.guardando()) {
      return;
    }
    const valores = this.formulario.getRawValue();
    this.guardando.set(true);
    this.error.set(null);
    this.api
      .crearBloqueo({
        canchaId: valores.canchaId === TODO_EL_COMPLEJO ? null : valores.canchaId,
        fecha: valores.fecha || null,
        inicio: valores.inicio,
        fin: valores.fin,
        motivo: valores.motivo.trim(),
        confirmar: confirmado,
      })
      .subscribe({
        next: (bloqueo) => this.ref.close(bloqueo),
        error: (error: unknown) => {
          this.guardando.set(false);
          if (!confirmado && codigoDe(error) === RESERVAS_ACTIVAS) {
            confirmar(this.dialogo, {
              titulo: 'Hay reservas en ese horario',
              mensaje: mensajeDe(error),
              confirmar: 'Bloquear de todos modos',
              destructiva: true,
            }).subscribe((si) => si && this.enviar(true));
            return;
          }
          this.error.set(mensajeDe(error));
        },
      });
  }
}
