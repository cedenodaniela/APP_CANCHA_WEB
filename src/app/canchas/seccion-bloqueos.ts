import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';
import { mensajeDe } from '../core/errores';
import { TiempoReal } from '../core/tiempo-real';
import { fechaLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { PaginadorEnEspanol } from '../shared/paginador-es';
import { confirmar } from '../shared/dialogo-confirmacion';
import { CanchasApi } from './canchas-api';
import { DialogoBloqueo } from './dialogo-bloqueo';
import { Bloqueo, Cancha } from './modelos';

/** Bloqueos por página: la lista crece con el tiempo y nunca se muestra entera (RNF-11). */
export const BLOQUEOS_POR_PAGINA = 10;

/**
 * Pestaña «Bloqueos» de la pantalla 15 (RF-21 con las reglas de RF-05): los bloqueos de hoy
 * en adelante, en el orden en que los envía el backend. Eliminar uno siempre se confirma.
 */
@Component({
  selector: 'cw-seccion-bloqueos',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatTooltipModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // El paginador se traduce aquí y no en app.config, para no cargarlo antes de que se use.
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
  templateUrl: './seccion-bloqueos.html',
  styleUrl: '../shared/estilos-seccion.scss',
})
export class SeccionBloqueos implements OnInit {
  private readonly api = inject(CanchasApi);
  private readonly dialogo = inject(MatDialog);

  protected readonly columnas = ['fecha', 'horario', 'cancha', 'motivo', 'acciones'];
  protected readonly porPagina = BLOQUEOS_POR_PAGINA;
  protected readonly bloqueos = signal<Bloqueo[]>([]);
  protected readonly canchas = signal<Cancha[]>([]);
  protected readonly pagina = signal(0);
  protected readonly visibles = computed(() =>
    this.bloqueos().slice(this.pagina() * this.porPagina, (this.pagina() + 1) * this.porPagina),
  );
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);
  protected readonly ocupado = signal<number | null>(null);
  protected readonly fecha = fechaLegible;

  constructor() {
    // RNF-14: un bloqueo creado o quitado por otro administrador aparece sin recargar.
    inject(TiempoReal).cambios.pipe(takeUntilDestroyed()).subscribe(() => this.cargar(true));
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected nombreCancha(bloqueo: Bloqueo): string {
    if (bloqueo.canchaId == null) {
      return 'Todo el complejo';
    }
    return this.canchas().find((c) => c.id === bloqueo.canchaId)?.nombre ?? `Cancha ${bloqueo.canchaId}`;
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.pagina.set(evento.pageIndex);
  }

  protected nuevo(): void {
    this.dialogo
      .open(DialogoBloqueo, { data: this.canchas(), autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((creado: Bloqueo | undefined) => {
        if (creado) {
          this.error.set(null);
          this.exito.set(`Se bloqueó el ${fechaLegible(creado.fecha)} de ${creado.inicio} a ${creado.fin}.`);
          this.cargar();
        }
      });
  }

  protected eliminar(bloqueo: Bloqueo): void {
    confirmar(this.dialogo, {
      titulo: 'Eliminar bloqueo',
      mensaje: `${this.nombreCancha(bloqueo)} volverá a estar disponible el ${fechaLegible(bloqueo.fecha)} de ${bloqueo.inicio} a ${bloqueo.fin}.`,
      confirmar: 'Eliminar',
      destructiva: true,
    }).subscribe((si) => {
      if (!si) {
        return;
      }
      this.ocupado.set(bloqueo.id);
      this.api.eliminarBloqueo(bloqueo.id).subscribe({
        next: () => {
          this.ocupado.set(null);
          this.bloqueos.update((lista) => lista.filter((b) => b.id !== bloqueo.id));
          this.ajustarPagina();
          this.error.set(null);
          this.exito.set('Se eliminó el bloqueo.');
        },
        error: (error: unknown) => {
          this.ocupado.set(null);
          this.exito.set(null);
          this.error.set(mensajeDe(error));
        },
      });
    });
  }

  /** @param enSilencio sin reemplazar la tabla por el indicador: la recarga la pidió el tiempo real */
  private cargar(enSilencio = false): void {
    if (!enSilencio) {
      this.cargando.set(true);
    }
    forkJoin({ bloqueos: this.api.bloqueos(), canchas: this.api.canchas() }).subscribe({
      next: ({ bloqueos, canchas }) => {
        this.bloqueos.set(bloqueos);
        this.canchas.set(canchas);
        this.ajustarPagina();
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }

  /** Si se borró el último de la página, vuelve a la anterior. */
  private ajustarPagina(): void {
    const ultima = Math.max(0, Math.ceil(this.bloqueos().length / this.porPagina) - 1);
    if (this.pagina() > ultima) {
      this.pagina.set(ultima);
    }
  }
}
