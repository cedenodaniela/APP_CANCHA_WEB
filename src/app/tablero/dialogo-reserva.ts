import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { VisorComprobante } from '../comprobantes/visor-comprobante';
import { mensajeDe } from '../core/errores';
import { fechaLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { confirmar } from '../shared/dialogo-confirmacion';
import { ESTADO_RESERVA, METODO_PAGO, ReservaSemana } from './modelos';
import { TableroApi } from './tablero-api';

export interface DatosDialogoReserva {
  reserva: ReservaSemana;
  cancha: string;
}

export interface ResultadoDialogoReserva {
  cancelada: boolean;
  mensaje: string;
}

/**
 * Detalle de una reserva de la agenda semanal (RF-19) con las acciones del panel web: abrir el
 * comprobante (RF-20) y cancelar cuando RF-12 lo permite. Si se puede cancelar lo dice el backend
 * (`cancelable`); cobrar en efectivo y marcar inasistencia se hacen desde la app.
 */
@Component({
  selector: 'cw-dialogo-reserva',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, RouterLink, VisorComprobante, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Reserva de {{ datos.cancha }}</h2>
    <mat-dialog-content>
      @if (error(); as mensaje) {
        <cw-aviso [texto]="mensaje" />
      }
      <div class="contenido" [class.con-comprobante]="verComprobante()">
        <dl class="datos">
          <dt>Estado</dt>
          <dd>
            <span class="estado" [class]="estado.clase" data-prueba="estado-reserva">{{ estado.texto }}</span>
          </dd>
          <dt>Fecha</dt>
          <dd>{{ fecha }}</dd>
          <dt>Horario</dt>
          <dd>{{ r.inicio }} – {{ r.fin }}</dd>
          <dt>Cliente</dt>
          <dd>{{ r.cliente || 'Sin nombre' }}</dd>
          <dt>Teléfono</dt>
          <dd>{{ r.telefono || 'No registrado' }}</dd>
          <dt>Pago</dt>
          <dd>{{ metodo }}</dd>
          <dt>Total</dt>
          <dd>\${{ r.total }}</dd>
          @if (r.montoAPagar !== r.total) {
            <dt>Por pagar</dt>
            <dd>\${{ r.montoAPagar }} <span class="secundario">(el resto con saldo a favor)</span></dd>
          }
        </dl>
        @if (verComprobante()) {
          <cw-visor-comprobante class="visor" [reservaId]="r.id" />
        }
      </div>
      @if (r.estado === 'EN_VERIFICACION') {
        <p class="nota">
          <mat-icon aria-hidden="true">info</mat-icon>
          El comprobante espera verificación. Mientras tanto la reserva no se puede cancelar.
        </p>
      } @else if (!r.cancelable && (r.estado === 'PENDIENTE_COMPROBANTE' || r.estado === 'CONFIRMADA' || r.estado === 'PAGADA')) {
        <p class="nota">
          <mat-icon aria-hidden="true">schedule</mat-icon>
          Ya pasó el plazo para cancelar esta reserva.
        </p>
      }
      @if (r.metodoPago === 'EFECTIVO' && r.estado === 'CONFIRMADA') {
        <p class="nota">
          <mat-icon aria-hidden="true">smartphone</mat-icon>
          El pago en efectivo y la inasistencia se registran desde la app.
        </p>
      }
    </mat-dialog-content>
    <mat-dialog-actions>
      @if (r.tieneComprobante) {
        <button mat-stroked-button type="button" (click)="alternarComprobante()" data-prueba="ver-comprobante">
          <mat-icon aria-hidden="true">{{ verComprobante() ? 'visibility_off' : 'receipt_long' }}</mat-icon>
          {{ verComprobante() ? 'Ocultar comprobante' : 'Ver comprobante' }}
        </button>
      }
      @if (r.estado === 'EN_VERIFICACION') {
        <a mat-stroked-button routerLink="/comprobantes" mat-dialog-close data-prueba="ir-a-verificar">Ir a verificar</a>
      }
      <span class="espacio"></span>
      @if (r.cancelable) {
        <button mat-button type="button" class="peligro" [disabled]="cancelando()" (click)="cancelar()" data-prueba="cancelar-reserva">
          @if (cancelando()) {
            <mat-spinner diameter="18" aria-hidden="true" />
          }
          Cancelar reserva
        </button>
      }
      <button mat-flat-button type="button" mat-dialog-close [disabled]="cancelando()">Cerrar</button>
    </mat-dialog-actions>
  `,
  styleUrl: './dialogo-reserva.scss',
})
export class DialogoReserva {
  protected readonly datos = inject<DatosDialogoReserva>(MAT_DIALOG_DATA);
  private readonly api = inject(TableroApi);
  private readonly dialogo = inject(MatDialog);
  private readonly ref = inject(MatDialogRef<DialogoReserva, ResultadoDialogoReserva>);

  protected readonly r = this.datos.reserva;
  protected readonly estado = ESTADO_RESERVA[this.r.estado];
  protected readonly metodo = METODO_PAGO[this.r.metodoPago];
  protected readonly fecha = fechaLegible(this.r.fecha);
  protected readonly verComprobante = signal(false);
  protected readonly cancelando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected alternarComprobante(): void {
    this.verComprobante.update((v) => !v);
  }

  protected cancelar(): void {
    confirmar(this.dialogo, {
      titulo: 'Cancelar reserva',
      mensaje: `La reserva de ${this.r.cliente || 'este cliente'} del ${this.fecha} de ${this.r.inicio} a ${this.r.fin} se cancelará y el horario quedará libre. Lo pagado pasa al saldo a favor del cliente; no se devuelve dinero.`,
      confirmar: 'Cancelar reserva',
      volver: 'Volver',
      destructiva: true,
    }).subscribe((si) => {
      if (!si) {
        return;
      }
      this.cancelando.set(true);
      this.error.set(null);
      this.api.cancelar(this.r.id).subscribe({
        next: (respuesta) => {
          const saldo = Number(respuesta.saldoAcreditado) > 0 ? ` Se acreditaron $${respuesta.saldoAcreditado} a su saldo a favor.` : '';
          this.ref.close({
            cancelada: true,
            mensaje: `Se canceló la reserva de ${this.r.cliente || 'el cliente'} del ${this.fecha} de ${this.r.inicio} a ${this.r.fin}.${saldo}`,
          });
        },
        error: (error: unknown) => {
          this.cancelando.set(false);
          this.error.set(mensajeDe(error));
        },
      });
    });
  }
}
