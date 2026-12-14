import { ChangeDetectionStrategy, Component, computed, inject, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { codigoDe, mensajeDe } from '../core/errores';
import { TiempoReal } from '../core/tiempo-real';
import { fechaHoraLegible, fechaLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { ComprobantesApi } from './comprobantes-api';
import { DialogoRechazo, ResultadoRechazo } from './dialogo-rechazo';
import { CODIGOS_YA_VERIFICADO, ComprobantePendiente } from './modelos';
import { EstadoImagen, VisorComprobante } from './visor-comprobante';

/**
 * Pestaña «Por revisar» de la pantalla 14 (RF-20, CU-22).
 *
 * La lista llega ordenada desde el backend: primero los que el cliente quiso cancelar (RN-11) y
 * después del más antiguo al más reciente. Al elegir uno se ve ampliado junto a la reserva; no se
 * puede aprobar ni rechazar mientras la imagen no cargó (CU-22, 3b). Si otro administrador o la app
 * lo verificó antes, se muestra «Este comprobante ya fue verificado» y la lista se recarga (3a).
 */
@Component({
  selector: 'cw-bandeja-comprobantes',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, Aviso, VisorComprobante],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bandeja-comprobantes.html',
  styleUrl: './bandeja-comprobantes.scss',
})
export class BandejaComprobantes implements OnInit {
  /** Cuántos quedan por revisar, para el título de la pestaña. */
  readonly cantidad = output<number>();

  private readonly api = inject(ComprobantesApi);
  private readonly dialogo = inject(MatDialog);

  protected readonly pendientes = signal<ComprobantePendiente[]>([]);
  protected readonly elegidoId = signal<number | null>(null);
  protected readonly elegido = computed(
    () => this.pendientes().find((c) => c.reservaId === this.elegidoId()) ?? null,
  );
  protected readonly imagen = signal<EstadoImagen>('cargando');
  protected readonly cargando = signal(true);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);
  protected readonly fecha = fechaLegible;
  protected readonly fechaHora = fechaHoraLegible;

  constructor() {
    // RNF-14: llegan comprobantes nuevos y salen los que revisó otro administrador, sin recargar.
    inject(TiempoReal).cambios.pipe(takeUntilDestroyed()).subscribe(() => this.cargar());
  }

  ngOnInit(): void {
    this.cargar();
  }

  /** Lo que debió transferir el cliente: el total menos el saldo usado, calculado por el backend. */
  protected monto(c: ComprobantePendiente): string {
    return c.montoEsperado ?? c.total;
  }

  protected elegir(comprobante: ComprobantePendiente): void {
    this.elegidoId.set(comprobante.reservaId);
  }

  protected recargar(): void {
    this.exito.set(null);
    this.cargar();
  }

  protected aprobar(comprobante: ComprobantePendiente): void {
    if (this.enviando() || this.imagen() !== 'lista') {
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.api.aprobar(comprobante.reservaId).subscribe({
      next: () => {
        this.enviando.set(false);
        this.quitar(comprobante);
        this.avisar(`Se aprobó el pago de ${comprobante.cliente}. La reserva quedó «Pagada».`);
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        this.fallar(error);
      },
    });
  }

  protected rechazar(comprobante: ComprobantePendiente): void {
    if (this.enviando() || this.imagen() !== 'lista') {
      return;
    }
    this.dialogo
      .open(DialogoRechazo, { data: comprobante, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((resultado: ResultadoRechazo | undefined) => {
        if (!resultado) {
          return;
        }
        if ('yaVerificado' in resultado) {
          this.yaVerificado(resultado.yaVerificado);
          return;
        }
        this.quitar(comprobante);
        this.avisar(`Se rechazó el comprobante de ${comprobante.cliente}. El horario quedó libre.`);
      });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.api.pendientes().subscribe({
      next: (pendientes) => {
        this.cargando.set(false);
        this.pendientes.set(pendientes);
        this.cantidad.emit(pendientes.length);
        // Se mantiene el elegido si sigue en la lista; si no, se elige el primero.
        if (!pendientes.some((c) => c.reservaId === this.elegidoId())) {
          this.elegidoId.set(pendientes[0]?.reservaId ?? null);
        }
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }

  /** Lo quita de la lista y pasa al siguiente, para revisar en fila. */
  private quitar(comprobante: ComprobantePendiente): void {
    const lista = this.pendientes();
    const indice = lista.findIndex((c) => c.reservaId === comprobante.reservaId);
    const resto = lista.filter((c) => c.reservaId !== comprobante.reservaId);
    this.pendientes.set(resto);
    this.cantidad.emit(resto.length);
    this.elegidoId.set(resto[Math.min(indice, resto.length - 1)]?.reservaId ?? null);
  }

  private fallar(error: unknown): void {
    const codigo = codigoDe(error);
    if (codigo && CODIGOS_YA_VERIFICADO.includes(codigo)) {
      this.yaVerificado(mensajeDe(error));
      return;
    }
    this.exito.set(null);
    this.error.set(mensajeDe(error));
  }

  /** CU-22, 3a: se avisa con el mensaje del backend y se recarga la lista. */
  private yaVerificado(mensaje: string): void {
    this.exito.set(null);
    this.error.set(mensaje);
    this.cargar();
  }

  private avisar(texto: string): void {
    this.error.set(null);
    this.exito.set(texto);
  }
}
