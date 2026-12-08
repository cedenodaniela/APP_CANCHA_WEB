import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { ConfiguracionApi } from './configuracion-api';
import { RespuestaInvitacion } from './modelos';

/**
 * Invitar a un administrador nuevo (RF-22): nombre, apellido y correo. La cuenta se crea sin
 * contraseña y la persona la crea con el enlace que le llega por correo. Un correo repetido o
 * un dato vacío los explica el backend.
 */
@Component({
  selector: 'cw-dialogo-invitacion',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Invitar administrador</h2>
    <form [formGroup]="formulario" (ngSubmit)="invitar()" novalidate>
      <mat-dialog-content class="campos">
        <p class="explicacion">
          <mat-icon aria-hidden="true">mail</mat-icon>
          Le enviaremos un enlace para crear su contraseña. Hasta entonces, la cuenta no puede iniciar sesión.
        </p>
        @if (error(); as mensaje) {
          <cw-aviso [texto]="mensaje" />
        }
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Nombre</mat-label>
            <input matInput formControlName="nombre" maxlength="100" autocomplete="off" data-prueba="nombre-admin" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Apellido</mat-label>
            <input matInput formControlName="apellido" maxlength="100" autocomplete="off" data-prueba="apellido-admin" />
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>Correo electrónico</mat-label>
          <input
            matInput
            type="email"
            inputmode="email"
            formControlName="email"
            maxlength="150"
            autocomplete="off"
            data-prueba="correo-admin"
          />
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close [disabled]="enviando()">Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="enviando()" data-prueba="enviar-invitacion">
          @if (enviando()) {
            <mat-spinner diameter="18" aria-hidden="true" />
          }
          Enviar invitación
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 480px;
      max-width: 100%;
    }
    .explicacion {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 0 0 12px;
      color: var(--cw-texto-suave);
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
export class DialogoInvitacion {
  private readonly api = inject(ConfiguracionApi);
  private readonly ref = inject(MatDialogRef<DialogoInvitacion, RespuestaInvitacion>);

  protected readonly formulario = inject(NonNullableFormBuilder).group({ nombre: '', apellido: '', email: '' });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected invitar(): void {
    if (this.enviando()) {
      return;
    }
    const { nombre, apellido, email } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    this.api.invitar({ nombre: nombre.trim(), apellido: apellido.trim(), email: email.trim() }).subscribe({
      next: (respuesta) => this.ref.close(respuesta),
      error: (error: unknown) => {
        this.enviando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}
