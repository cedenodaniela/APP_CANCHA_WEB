import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { mensajeDe } from '../core/errores';
import { fechaHoraLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { confirmar } from '../shared/dialogo-confirmacion';
import { PaginadorEnEspanol } from '../shared/paginador-es';
import { ConfiguracionApi } from './configuracion-api';
import { DialogoInvitacion } from './dialogo-invitacion';
import { Administrador, EstadoCuenta, RespuestaInvitacion } from './modelos';

/** Cuentas por página: la lista nunca se muestra entera (RNF-11). */
export const ADMINISTRADORES_POR_PAGINA = 10;

/** Texto, icono y clase de cada estado: nunca solo color (AGENTS.md §6). */
export const ESTADO_CUENTA: Record<EstadoCuenta, { texto: string; icono: string; clase: string }> = {
  ACTIVA: { texto: 'Activa', icono: 'check_circle', clase: 'estado--activa' },
  INVITADA: { texto: 'Invitada', icono: 'schedule_send', clase: 'estado--pendiente' },
  INACTIVA: { texto: 'Inactiva', icono: 'block', clase: 'estado--inactiva' },
};

/**
 * Pestaña «Administradores» de la pantalla 16 (RF-22): invitar, reenviar la invitación,
 * desactivar y reactivar cuentas. Si se puede desactivar una cuenta lo decide el backend; el
 * panel solo esconde la acción sobre la cuenta propia y muestra el mensaje que recibe.
 */
@Component({
  selector: 'cw-seccion-administradores',
  imports: [MatButtonModule, MatIconModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // El paginador se traduce aquí y no en app.config, para no cargarlo antes de que se use.
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
  templateUrl: './seccion-administradores.html',
  styleUrl: '../shared/estilos-seccion.scss',
})
export class SeccionAdministradores implements OnInit {
  private readonly api = inject(ConfiguracionApi);
  private readonly dialogo = inject(MatDialog);

  protected readonly columnas = ['nombre', 'email', 'estado', 'acciones'];
  protected readonly porPagina = ADMINISTRADORES_POR_PAGINA;
  protected readonly administradores = signal<Administrador[]>([]);
  protected readonly pagina = signal(0);
  protected readonly visibles = computed(() =>
    this.administradores().slice(this.pagina() * this.porPagina, (this.pagina() + 1) * this.porPagina),
  );
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);
  protected readonly ocupado = signal<number | null>(null);
  protected readonly fechaHora = fechaHoraLegible;

  ngOnInit(): void {
    this.cargar();
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.pagina.set(evento.pageIndex);
  }

  protected invitar(): void {
    this.dialogo
      .open(DialogoInvitacion, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((respuesta: RespuestaInvitacion | undefined) => {
        if (respuesta) {
          this.informar(respuesta);
          this.cargar();
        }
      });
  }

  protected reenviar(administrador: Administrador): void {
    this.ocupado.set(administrador.id);
    this.api.reenviarInvitacion(administrador.id).subscribe({
      next: (respuesta) => {
        this.ocupado.set(null);
        this.reemplazar(respuesta.administrador);
        this.informar(respuesta);
      },
      error: (error: unknown) => this.fallar(error),
    });
  }

  protected desactivar(administrador: Administrador): void {
    confirmar(this.dialogo, {
      titulo: 'Desactivar administrador',
      mensaje: `${nombreCompleto(administrador)} ya no podrá iniciar sesión en el panel ni en la app. Puedes reactivar la cuenta después.`,
      confirmar: 'Desactivar',
      destructiva: true,
    }).subscribe((si) => {
      if (si) {
        this.cambiarEstado(administrador, false);
      }
    });
  }

  protected reactivar(administrador: Administrador): void {
    this.cambiarEstado(administrador, true);
  }

  protected estadoDe(administrador: Administrador): (typeof ESTADO_CUENTA)[EstadoCuenta] {
    return ESTADO_CUENTA[administrador.estado];
  }

  protected nombre(administrador: Administrador): string {
    return nombreCompleto(administrador);
  }

  private cambiarEstado(administrador: Administrador, activo: boolean): void {
    this.ocupado.set(administrador.id);
    this.api.cambiarEstado(administrador.id, activo).subscribe({
      next: (cambiado) => {
        this.ocupado.set(null);
        this.reemplazar(cambiado);
        this.error.set(null);
        this.exito.set(
          activo
            ? `Se reactivó la cuenta de ${nombreCompleto(cambiado)}.`
            : `Se desactivó la cuenta de ${nombreCompleto(cambiado)}.`,
        );
      },
      error: (error: unknown) => this.fallar(error),
    });
  }

  private informar(respuesta: RespuestaInvitacion): void {
    if (respuesta.correoEnviado) {
      this.error.set(null);
      this.exito.set(respuesta.mensaje);
    } else {
      this.exito.set(null);
      this.error.set(respuesta.mensaje);
    }
  }

  private fallar(error: unknown): void {
    this.ocupado.set(null);
    this.exito.set(null);
    this.error.set(mensajeDe(error));
  }

  private reemplazar(cambiado: Administrador): void {
    this.administradores.update((lista) => lista.map((a) => (a.id === cambiado.id ? cambiado : a)));
  }

  private cargar(): void {
    this.cargando.set(true);
    this.api.administradores().subscribe({
      next: (lista) => {
        this.administradores.set(lista);
        const ultima = Math.max(0, Math.ceil(lista.length / this.porPagina) - 1);
        if (this.pagina() > ultima) {
          this.pagina.set(ultima);
        }
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}

function nombreCompleto(administrador: Administrador): string {
  return `${administrador.nombre} ${administrador.apellido}`;
}
