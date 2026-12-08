import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { errorLegible, mensajeDe } from '../core/errores';
import { fechaLegible, hoyEnElComplejo, rangoLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { PaginadorEnEspanol } from '../shared/paginador-es';
import { mesLegible, moverPeriodo, Ocupacion, Periodo, periodoDe, Reporte, TipoPeriodo } from './modelos';
import { nombreDelArchivo, ReportesApi } from './reportes-api';

/** Una fila de la tabla de ocupación: todo el complejo o una cancha, en todo el día o en una franja. */
interface FilaOcupacion {
  clave: string;
  cancha: string;
  franja: string;
  /** Primera fila de su grupo (todo el día): va en negrita y con borde arriba. */
  esTotal: boolean;
  ocupacion: Ocupacion;
}

type Inasistente = Reporte['inasistentes'][number];

const POR_PAGINA = 10;

/**
 * Pantalla 17 · Reportes con exportación (RF-23, CU-25).
 *
 * Los mismos indicadores y filtros de RF-17 que la app Android: semana o mes; ocupación por cancha y
 * franja; ingresos por transferencia, efectivo y saldo aplicado; cancelaciones, inasistencias y
 * expiradas. «Exportar CSV» pide al backend el archivo del mismo periodo, con los mismos valores.
 */
@Component({
  selector: 'cw-reportes-pagina',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    Aviso,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reportes-pagina.html',
  styleUrl: './reportes-pagina.scss',
})
export class ReportesPagina implements OnInit {
  private readonly api = inject(ReportesApi);

  protected readonly periodo = signal<Periodo>(periodoDe('semana', hoyEnElComplejo(), hoyEnElComplejo()));
  protected readonly reporte = signal<Reporte | null>(null);
  protected readonly cargando = signal(true);
  protected readonly exportando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly titulo = computed(() => {
    const p = this.periodo();
    return p.tipo === 'mes' ? mesLegible(p.desde) : rangoLegible(p.desde, p.hasta);
  });
  protected readonly detalleTitulo = computed(() => {
    const p = this.periodo();
    if (p.esActual) {
      return p.tipo === 'mes' ? `Del 1 a hoy, ${fechaLegible(p.hasta)}` : 'Hasta hoy';
    }
    return p.tipo === 'mes' ? rangoLegible(p.desde, p.hasta) : '';
  });

  protected readonly columnasOcupacion = ['cancha', 'franja', 'disponibles', 'reservadas', 'ocupacion'];
  protected readonly filasOcupacion = computed<FilaOcupacion[]>(() => {
    const r = this.reporte();
    if (!r) {
      return [];
    }
    const grupo = (clave: string, cancha: string, total: Ocupacion, franjas: Reporte['porFranja']): FilaOcupacion[] => [
      { clave: `${clave}-dia`, cancha, franja: 'Todo el día', esTotal: true, ocupacion: total },
      ...franjas.map((f) => ({
        clave: `${clave}-${f.inicio}`,
        cancha,
        franja: `${f.inicio} a ${f.fin}`,
        esTotal: false,
        ocupacion: f.ocupacion,
      })),
    ];
    return [
      ...grupo('todas', 'Todas las canchas', r.ocupacion, r.porFranja),
      ...r.porCancha.flatMap((c) => grupo(`cancha-${c.id}`, c.nombre, c.ocupacion, c.porFranja)),
    ];
  });

  protected readonly columnasDia = ['fecha', 'horas', 'cobrado'];
  protected readonly paginaDia = signal(0);
  protected readonly dias = computed(() => {
    const todos = this.reporte()?.porDia ?? [];
    return todos.slice(this.paginaDia() * POR_PAGINA, (this.paginaDia() + 1) * POR_PAGINA);
  });

  protected readonly columnasInasistentes = ['nombre', 'telefono', 'inasistencias'];
  protected readonly orden = signal<Sort>({ active: 'inasistencias', direction: 'desc' });
  protected readonly paginaInasistentes = signal(0);
  protected readonly inasistentes = computed(() => {
    const lista = [...(this.reporte()?.inasistentes ?? [])];
    const { active, direction } = this.orden();
    if (direction) {
      const signo = direction === 'asc' ? 1 : -1;
      lista.sort((a, b) => signo * comparar(a, b, active));
    }
    return lista.slice(this.paginaInasistentes() * POR_PAGINA, (this.paginaInasistentes() + 1) * POR_PAGINA);
  });

  protected readonly porPagina = POR_PAGINA;
  protected readonly fecha = fechaLegible;

  ngOnInit(): void {
    this.cargar();
  }

  protected cambiarTipo(tipo: TipoPeriodo): void {
    const hoy = hoyEnElComplejo();
    this.periodo.set(periodoDe(tipo, hoy, hoy));
    this.cargar();
  }

  protected mover(paso: -1 | 1): void {
    this.periodo.set(moverPeriodo(this.periodo(), paso, hoyEnElComplejo()));
    this.cargar();
  }

  protected ordenar(orden: Sort): void {
    this.orden.set(orden);
    this.paginaInasistentes.set(0);
  }

  protected paginarDias(evento: PageEvent): void {
    this.paginaDia.set(evento.pageIndex);
  }

  protected paginarInasistentes(evento: PageEvent): void {
    this.paginaInasistentes.set(evento.pageIndex);
  }

  /** Ancho de la barra de ocupación, entre 0 y 100. */
  protected ancho(ocupacion: Ocupacion): number {
    return Math.min(100, Math.max(0, Number(ocupacion.porcentaje)));
  }

  protected exportar(): void {
    const { desde, hasta } = this.periodo();
    this.exportando.set(true);
    this.error.set(null);
    this.api.csv(desde, hasta).subscribe({
      next: (respuesta) => {
        this.exportando.set(false);
        if (respuesta.body) {
          guardarArchivo(respuesta.body, nombreDelArchivo(respuesta, desde, hasta));
        }
      },
      error: async (error: unknown) => {
        const legible = await errorLegible(error);
        this.exportando.set(false);
        this.error.set(mensajeDe(legible));
      },
    });
  }

  private cargar(): void {
    const { desde, hasta } = this.periodo();
    this.cargando.set(true);
    this.error.set(null);
    this.paginaDia.set(0);
    this.paginaInasistentes.set(0);
    this.api.reporte(desde, hasta).subscribe({
      next: (reporte) => {
        this.reporte.set(reporte);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.reporte.set(null);
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}

function comparar(a: Inasistente, b: Inasistente, columna: string): number {
  if (columna === 'inasistencias') {
    return a.inasistencias - b.inasistencias || a.nombre.localeCompare(b.nombre, 'es');
  }
  return a.nombre.localeCompare(b.nombre, 'es');
}

/** Descarga un archivo que ya está en memoria, con el nombre indicado. */
export function guardarArchivo(archivo: Blob, nombre: string): void {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.style.display = 'none';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  // Se libera después: algunos navegadores leen el enlace de forma asíncrona tras el clic.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
