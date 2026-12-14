import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { mensajeDe } from '../core/errores';
import { TiempoReal } from '../core/tiempo-real';
import { fechaHoraLegible, fechaLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { PaginadorEnEspanol } from '../shared/paginador-es';
import { COMPROBANTES_POR_PAGINA, ComprobantesApi } from './comprobantes-api';
import { ComprobanteHistorial, FiltroHistorial } from './modelos';

/**
 * Pestaña «Historial» de la pantalla 14 (RF-09, RF-20): todos los comprobantes, del más reciente
 * al más antiguo, con quién y cuándo los revisó. Paginado y filtrado en el backend.
 */
@Component({
  selector: 'cw-historial-comprobantes',
  imports: [MatButtonToggleModule, MatIconModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // El paginador se traduce aquí y no en app.config, para no cargarlo antes de que se use.
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
  templateUrl: './historial-comprobantes.html',
  styleUrl: '../shared/estilos-seccion.scss',
})
export class HistorialComprobantes implements OnInit {
  private readonly api = inject(ComprobantesApi);

  protected readonly columnas = ['cliente', 'reserva', 'monto', 'resultado', 'revision', 'motivo'];
  protected readonly porPagina = COMPROBANTES_POR_PAGINA;
  protected readonly filtro = signal<FiltroHistorial>('TODOS');
  protected readonly pagina = signal(0);
  protected readonly total = signal(0);
  protected readonly comprobantes = signal<ComprobanteHistorial[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly fecha = fechaLegible;
  protected readonly fechaHora = fechaHoraLegible;

  constructor() {
    // RNF-14: una revisión hecha en otro lado aparece sin recargar.
    inject(TiempoReal).cambios.pipe(takeUntilDestroyed()).subscribe(() => this.cargar());
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected filtrar(filtro: FiltroHistorial): void {
    this.filtro.set(filtro);
    this.pagina.set(0);
    this.cargar();
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.pagina.set(evento.pageIndex);
    this.cargar();
  }

  protected monto(c: ComprobanteHistorial): string {
    return c.montoEsperado ?? c.total;
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.historial(this.filtro(), this.pagina()).subscribe({
      next: (pagina) => {
        this.comprobantes.set(pagina.comprobantes);
        this.total.set(pagina.total);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}
