import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { mensajeDe } from '../core/errores';
import { AvisoPanel } from '../core/modelos';
import { TiempoReal } from '../core/tiempo-real';
import { fechaHoraLegible } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { PaginadorEnEspanol } from '../shared/paginador-es';
import { AVISOS_POR_PAGINA, AvisosApi } from './avisos-api';
import { AvisosEstado } from './avisos-estado';
import { destinoDeAviso, iconoDeAviso } from './destino-aviso';
import { PushWeb } from './push-web';

/**
 * Bandeja de avisos del administrador (RF-16, DERCAS 0.9): los mismos que recibe en la app, del más
 * nuevo al más viejo, paginados en el backend. Tocar uno lo marca leído y abre la pantalla donde se
 * atiende. Arriba, el control de las notificaciones del navegador.
 */
@Component({
  selector: 'cw-avisos-pagina',
  imports: [MatButtonModule, MatIconModule, MatPaginatorModule, MatProgressSpinnerModule, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEnEspanol }],
  templateUrl: './avisos-pagina.html',
  styleUrls: ['../shared/estilos-seccion.scss', './avisos-pagina.scss'],
})
export class AvisosPagina implements OnInit {
  private readonly api = inject(AvisosApi);
  private readonly estado = inject(AvisosEstado);
  private readonly router = inject(Router);
  protected readonly push = inject(PushWeb);

  protected readonly porPagina = AVISOS_POR_PAGINA;
  protected readonly avisos = signal<AvisoPanel[]>([]);
  protected readonly pagina = signal(0);
  protected readonly total = signal(0);
  protected readonly noLeidos = this.estado.noLeidos;
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly fechaHora = fechaHoraLegible;
  protected readonly icono = iconoDeAviso;

  constructor() {
    // Un aviso nuevo aparece arriba sin recargar.
    inject(TiempoReal)
      .avisosNuevos.pipe(takeUntilDestroyed())
      .subscribe(() => this.cargar(this.pagina()));
  }

  ngOnInit(): void {
    this.push.iniciar();
    this.cargar(0);
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.cargar(evento.pageIndex);
  }

  protected abrir(aviso: AvisoPanel): void {
    if (!aviso.leido) {
      this.api.marcarLeido(aviso.id).subscribe({ next: () => this.estado.refrescar(), error: () => undefined });
    }
    void this.router.navigateByUrl(destinoDeAviso(aviso.tipo));
  }

  protected marcarTodos(): void {
    this.api.marcarTodosLeidos().subscribe({
      next: () => this.cargar(this.pagina()),
      error: (e: unknown) => this.error.set(mensajeDe(e)),
    });
  }

  protected activarNotificaciones(): void {
    void this.push.activar();
  }

  private cargar(pagina: number): void {
    this.cargando.set(true);
    this.api.listar(pagina).subscribe({
      next: (p) => {
        this.avisos.set(p.avisos);
        this.pagina.set(p.pagina);
        this.total.set(p.total);
        this.estado.poner(p.noLeidos);
        this.error.set(null);
        this.cargando.set(false);
      },
      error: (e: unknown) => {
        this.error.set(mensajeDe(e));
        this.cargando.set(false);
      },
    });
  }
}
