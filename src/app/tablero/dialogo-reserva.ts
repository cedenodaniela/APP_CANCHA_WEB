import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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

/** La reserva cambió (cancelada, pagada o sin asistencia) y la agenda debe recargarse. */
export interface ResultadoDialogoReserva {
  cambiada: boolean;
  mensaje: string;
}

/**
 * Detalle de una reserva de la agenda semanal (RF-19) con las acciones del panel web: abrir el
 * comprobante (RF-20), cancelar cuando RF-12 lo permite y, en una reserva en efectivo confirmada,
 * registrar el pago o marcar «No asistió» (RF-10, DERCAS 0.7). Si se puede cancelar lo dice el backend
 * (`cancelable`); si la transición ya no vale, el backend responde 409 y se muestra su mensaje.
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
      @if (porCobrar) {
        <p class="nota" data-prueba="nota-cobro">
          <mat-icon aria-hidden="true">payments</mat-icon>
          @if (r.estado === 'POR_CERRAR') {
            El horario terminó sin registrar el pago. Si el cliente pagó \${{ r.montoAPagar }}, registra el pago; si no llegó, marca «No asistió».
          } @else if (r.inasistenciaMarcable) {
            Cuando el cliente pague \${{ r.montoAPagar }} en el complejo, registra el pago. Si no llegó, marca «No asistió».
          } @else {
            Cuando el cliente pague \${{ r.montoAPagar }} en el complejo, registra el pago. «No asistió» se puede marcar desde las {{ r.inicio }}, la hora de inicio.
          }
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
        <button mat-button type="button" class="peligro" [disabled]="ocupado()" (click)="cancelar()" data-prueba="cancelar-reserva">
          @if (enCurso() === 'cancelar') {
            <mat-spinner diameter="18" aria-hidden="true" />
          }
          Cancelar reserva
        </button>
      }
      @if (porCobrar) {
        @if (r.inasistenciaMarcable) {
          <button mat-stroked-button type="button" class="peligro" [disabled]="ocupado()" (click)="marcarInasistencia()" data-prueba="marcar-inasistencia">
            @if (enCurso() === 'inasistencia') {
              <mat-spinner diameter="18" aria-hidden="true" />
            } @else {
              <mat-icon aria-hidden="true">person_off</mat-icon>
            }
            No asistió
          </button>
        }
        <button mat-flat-button type="button" [disabled]="ocupado()" (click)="registrarPago()" data-prueba="registrar-pago">
          @if (enCurso() === 'pago') {
            <mat-spinner diameter="18" aria-hidden="true" />
          } @else {
            <mat-icon aria-hidden="true">payments</mat-icon>
          }
          Registrar pago
        </button>
      }
      @if (porCobrar) {
        <!-- La acción principal es «Registrar pago»: «Cerrar» queda como secundaria. -->
        <button mat-button type="button" mat-dialog-close [disabled]="ocupado()">Cerrar</button>
      } @else {
        <button mat-flat-button type="button" mat-dialog-close [disabled]="ocupado()">Cerrar</button>
      }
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
  /** Reserva en efectivo que espera el cobro (confirmada o por cerrar): lo decide el backend. */
  protected readonly porCobrar = this.r.cobrable;
  protected readonly verComprobante = signal(false);
  /** La acción que se está enviando; mientras tanto, los botones se deshabilitan. */
  protected readonly enCurso = signal<'cancelar' | 'pago' | 'inasistencia' | null>(null);
  protected readonly ocupado = computed(() => this.enCurso() !== null);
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
      this.enCurso.set('cancelar');
      this.error.set(null);
      this.api.cancelar(this.r.id).subscribe({
        next: (respuesta) => {
          const saldo = Number(respuesta.saldoAcreditado) > 0 ? ` Se acreditaron $${respuesta.saldoAcreditado} a su saldo a favor.` : '';
          this.ref.close({
            cambiada: true,
            mensaje: `Se canceló la reserva de ${this.r.cliente || 'el cliente'} del ${this.fecha} de ${this.r.inicio} a ${this.r.fin}.${saldo}`,
          });
        },
        error: (error: unknown) => this.fallo(error),
      });
    });
  }

  /** RF-10 · El cliente pagó en el complejo: CONFIRMADA → PAGADA. Suma al cobrado del día. */
  protected registrarPago(): void {
    confirmar(this.dialogo, {
      titulo: '¿Registrar el pago?',
      mensaje: `Confirma que recibiste $${this.r.montoAPagar} en efectivo de ${this.cliente}. La reserva quedará pagada.`,
      confirmar: 'Registrar pago',
      volver: 'Volver',
    }).subscribe((si) => {
      if (!si) {
        return;
      }
      this.enCurso.set('pago');
      this.error.set(null);
      this.api.registrarPagoEfectivo(this.r.id).subscribe({
        next: () =>
          this.ref.close({
            cambiada: true,
            mensaje: `Se registró el pago en efectivo de ${this.cliente} del ${this.fecha} de ${this.r.inicio} a ${this.r.fin}.`,
          }),
        error: (error: unknown) => this.fallo(error),
      });
    });
  }

  /**
   * RF-10, RN-08 · El cliente no llegó: CONFIRMADA o POR_CERRAR → NO_ASISTIO, desde la hora de inicio.
   * Es destructiva: pide confirmación.
   */
  protected marcarInasistencia(): void {
    confirmar(this.dialogo, {
      titulo: '¿Marcar inasistencia?',
      mensaje: `${this.cliente} quedará con una inasistencia. Según la política del complejo, puede quedar limitado a pagar por transferencia.`,
      confirmar: 'Marcar «No asistió»',
      volver: 'Volver',
      destructiva: true,
    }).subscribe((si) => {
      if (!si) {
        return;
      }
      this.enCurso.set('inasistencia');
      this.error.set(null);
      this.api.marcarInasistencia(this.r.id).subscribe({
        next: () =>
          this.ref.close({
            cambiada: true,
            mensaje: `Se registró la inasistencia de ${this.cliente} del ${this.fecha} de ${this.r.inicio} a ${this.r.fin}.`,
          }),
        error: (error: unknown) => this.fallo(error),
      });
    });
  }

  private get cliente(): string {
    return this.r.cliente || 'el cliente';
  }

  private fallo(error: unknown): void {
    this.enCurso.set(null);
    this.error.set(mensajeDe(error));
  }
}
