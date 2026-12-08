import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable } from 'rxjs';
import { mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { CanchasApi } from './canchas-api';
import { Cancha, SolicitudCancha } from './modelos';

/**
 * Alta y edición de una cancha (RF-04). El formulario no valida reglas: nombre repetido,
 * datos vacíos o medidas fuera de rango los explica el backend, igual que en la app.
 */
@Component({
  selector: 'cw-dialogo-cancha',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ cancha ? 'Editar cancha' : 'Nueva cancha' }}</h2>
    <form [formGroup]="formulario" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="campos">
        @if (error(); as mensaje) {
          <cw-aviso [texto]="mensaje" />
        }
        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="60" data-prueba="nombre" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Tipo de césped</mat-label>
          <input matInput formControlName="tipoCesped" placeholder="Sintético" maxlength="60" data-prueba="cesped" />
        </mat-form-field>
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Ancho</mat-label>
            <input matInput type="number" min="1" formControlName="anchoMetros" data-prueba="ancho" />
            <span matTextSuffix>m</span>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Largo</mat-label>
            <input matInput type="number" min="1" formControlName="largoMetros" data-prueba="largo" />
            <span matTextSuffix>m</span>
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close [disabled]="guardando()">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()" data-prueba="guardar-cancha">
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
      gap: 4px;
      min-width: 420px;
    }
    .fila {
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
export class DialogoCancha {
  protected readonly cancha = inject<Cancha | null>(MAT_DIALOG_DATA);
  private readonly api = inject(CanchasApi);
  private readonly ref = inject(MatDialogRef<DialogoCancha, Cancha>);

  protected readonly formulario = inject(NonNullableFormBuilder).group({
    nombre: this.cancha?.nombre ?? '',
    tipoCesped: this.cancha?.tipoCesped ?? '',
    anchoMetros: this.cancha?.anchoMetros ?? (null as number | null),
    largoMetros: this.cancha?.largoMetros ?? (null as number | null),
  });

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    const valores = this.formulario.getRawValue();
    const solicitud: SolicitudCancha = {
      nombre: valores.nombre.trim(),
      tipoCesped: valores.tipoCesped.trim(),
      anchoMetros: valores.anchoMetros,
      largoMetros: valores.largoMetros,
    };
    const envio: Observable<Cancha> = this.cancha
      ? this.api.editarCancha(this.cancha.id, solicitud)
      : this.api.crearCancha(solicitud);

    this.guardando.set(true);
    this.error.set(null);
    envio.subscribe({
      next: (cancha) => this.ref.close(cancha),
      error: (error: unknown) => {
        this.guardando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}
