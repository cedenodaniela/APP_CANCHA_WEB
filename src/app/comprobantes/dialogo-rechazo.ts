import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { codigoDe, mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { ComprobantesApi } from './comprobantes-api';
import { CODIGOS_YA_VERIFICADO, ComprobantePendiente, Verificacion } from './modelos';

/** Resultado del diálogo: el rechazo hecho, o el aviso de que otro ya lo verificó. */
export type ResultadoRechazo = { rechazado: Verificacion } | { yaVerificado: string };

/** Largo máximo del motivo que acepta el backend (RN-06); aquí solo limita lo que se escribe. */
const MOTIVO_MAXIMO = 300;

/**
 * Rechazo de un comprobante (RF-20 con las reglas de RF-09): exige un motivo, que el cliente
 * recibe en su aviso. Rechazar libera el horario, así que es una confirmación explícita.
 */
@Component({
  selector: 'cw-dialogo-rechazo',
  imports: [
    FormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Rechazar comprobante</h2>
    <mat-dialog-content class="campos">
      <p>
        La reserva de <strong>{{ comprobante.cliente }}</strong> pasará a «Rechazada», el horario
        quedará libre y el cliente recibirá el motivo.
      </p>
      @if (error(); as mensaje) {
        <cw-aviso [texto]="mensaje" />
      }
      <mat-form-field appearance="outline">
        <mat-label>Motivo del rechazo</mat-label>
        <textarea
          matInput
          rows="3"
          [maxlength]="maximo"
          [(ngModel)]="motivo"
          placeholder="Por ejemplo: el monto transferido no coincide"
          data-prueba="motivo-rechazo"
        ></textarea>
        <mat-hint align="end">{{ motivo.length }} / {{ maximo }}</mat-hint>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="enviando()">Cancelar</button>
      <button
        mat-flat-button
        type="button"
        class="rechazar"
        [disabled]="enviando()"
        (click)="rechazar()"
        data-prueba="confirmar-rechazo"
      >
        @if (enviando()) {
          <mat-spinner diameter="18" aria-hidden="true" />
        }
        Rechazar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 460px;
    }
    p {
      margin: 0;
      max-width: 52ch;
    }
    .rechazar {
      --mat-button-filled-container-color: var(--cw-rojo);
    }
    mat-spinner {
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
      --mat-progress-spinner-active-indicator-color: currentColor;
    }
  `,
})
export class DialogoRechazo {
  protected readonly comprobante = inject<ComprobantePendiente>(MAT_DIALOG_DATA);
  private readonly api = inject(ComprobantesApi);
  private readonly ref = inject(MatDialogRef<DialogoRechazo, ResultadoRechazo>);

  protected readonly maximo = MOTIVO_MAXIMO;
  protected motivo = '';
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  /** El motivo vacío no se valida aquí: el backend responde «Escribe el motivo del rechazo.». */
  protected rechazar(): void {
    if (this.enviando()) {
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.api.rechazar(this.comprobante.reservaId, this.motivo.trim()).subscribe({
      next: (rechazado) => this.ref.close({ rechazado }),
      error: (error: unknown) => {
        this.enviando.set(false);
        const codigo = codigoDe(error);
        if (codigo && CODIGOS_YA_VERIFICADO.includes(codigo)) {
          this.ref.close({ yaVerificado: mensajeDe(error) });
          return;
        }
        this.error.set(mensajeDe(error));
      },
    });
  }
}
