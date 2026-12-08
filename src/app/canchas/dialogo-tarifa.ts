import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import { mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { CanchasApi } from './canchas-api';
import { DIAS, DiaSemana, HORAS, NOMBRE_DIA, SolicitudTarifa, Tarifa } from './modelos';

/**
 * Alta y edición de una tarifa (RF-05): días, franja y precio por hora. Que dos tarifas no se
 * superpongan lo controla el backend (`TARIFA_SUPERPUESTA`) y su mensaje se muestra aquí.
 */
@Component({
  selector: 'cw-dialogo-tarifa',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ tarifa ? 'Editar tarifa' : 'Nueva tarifa' }}</h2>
    <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="campos">
        @if (error(); as mensaje) {
          <cw-aviso [texto]="mensaje" />
        }
        <span class="etiqueta" id="dias-tarifa">Días</span>
        <mat-button-toggle-group
          formControlName="dias"
          multiple
          hideMultipleSelectionIndicator
          aria-labelledby="dias-tarifa"
          class="dias"
        >
          @for (dia of dias; track dia) {
            <mat-button-toggle [value]="dia">{{ nombreDia[dia].slice(0, 3) }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
        <div class="fila">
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
          <mat-form-field appearance="outline">
            <mat-label>Precio por hora</mat-label>
            <span matTextPrefix>$&nbsp;</span>
            <input matInput formControlName="precioHora" inputmode="decimal" placeholder="20.00" data-prueba="precio" />
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close [disabled]="guardando()">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()" data-prueba="guardar-tarifa">
          @if (guardando()) {
            <mat-spinner diameter="18" aria-hidden="true" />
          }
          Guardar
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 520px;
    }
    .etiqueta {
      font: var(--mat-sys-label-large);
      color: var(--cw-texto-suave);
    }
    .dias {
      align-self: flex-start;
      margin-bottom: 12px;
      --mat-button-toggle-selected-state-background-color: var(--cw-verde-tierno);
      --mat-button-toggle-selected-state-text-color: var(--cw-verde-oscuro);
    }
    .fila {
      display: grid;
      grid-template-columns: 1fr 1fr 1.2fr;
      gap: 12px;
    }
    cw-aviso {
      margin-bottom: 8px;
    }
    mat-spinner {
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
      --mat-progress-spinner-active-indicator-color: currentColor;
    }
  `,
})
export class DialogoTarifa {
  protected readonly tarifa = inject<Tarifa | null>(MAT_DIALOG_DATA);
  private readonly api = inject(CanchasApi);
  private readonly ref = inject(MatDialogRef<DialogoTarifa, Tarifa>);

  protected readonly dias = DIAS;
  protected readonly nombreDia = NOMBRE_DIA;
  protected readonly horas = HORAS;

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    dias: [this.tarifa?.dias ?? [...DIAS]] as [DiaSemana[]],
    inicio: this.tarifa?.inicio ?? '10:00',
    fin: this.tarifa?.fin ?? '18:00',
    precioHora: this.tarifa?.precioHora ?? '',
  });

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    const valores = this.formulario.getRawValue();
    const precio = valores.precioHora.trim().replace(',', '.');
    const solicitud: SolicitudTarifa = {
      dias: DIAS.filter((dia) => valores.dias.includes(dia)),
      inicio: valores.inicio,
      fin: valores.fin,
      precioHora: precio === '' ? null : precio,
    };
    const envio: Observable<Tarifa> = this.tarifa
      ? this.api.editarTarifa(this.tarifa.id, solicitud)
      : this.api.crearTarifa(solicitud);

    this.guardando.set(true);
    this.error.set(null);
    envio.subscribe({
      next: (tarifa) => this.ref.close(tarifa),
      error: (error: unknown) => {
        this.guardando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}
