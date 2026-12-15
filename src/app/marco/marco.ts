import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AvisosApi } from '../avisos/avisos-api';
import { AvisosEstado } from '../avisos/avisos-estado';
import { destinoDeAviso } from '../avisos/destino-aviso';
import { PushWeb } from '../avisos/push-web';
import { RUTA_INICIO_SESION } from '../core/interceptor-jwt';
import { AvisoPanel } from '../core/modelos';
import { Sesion } from '../core/sesion';
import { TiempoReal } from '../core/tiempo-real';

/** Tiempo que el aviso flotante queda a la vista; luego sigue en la bandeja. */
export const DURACION_AVISO_MS = 10_000;

/** Una sección del menú lateral del panel. */
interface Seccion {
  ruta: string;
  texto: string;
  icono: string;
}

/** Secciones del panel en el orden de la iteración 5; se agregan a medida que existen. */
export const SECCIONES: readonly Seccion[] = [
  { ruta: '/tablero', texto: 'Tablero', icono: 'space_dashboard' },
  { ruta: '/comprobantes', texto: 'Comprobantes', icono: 'receipt_long' },
  { ruta: '/canchas', texto: 'Canchas y tarifas', icono: 'stadium' },
  { ruta: '/reportes', texto: 'Reportes', icono: 'bar_chart' },
  { ruta: '/configuracion', texto: 'Configuración', icono: 'settings' },
  { ruta: '/perfil', texto: 'Mi perfil', icono: 'person' },
];

/**
 * Marco de las pantallas del panel: barra superior en negro azulado, como las de la app
 * Android, y menú lateral fijo con las secciones. Lo usan todas las pantallas con sesión.
 *
 * Mientras está abierto mantiene la conexión de tiempo real (RNF-14) y muestra si está «En vivo».
 * También muestra la campana con los avisos sin leer y cada aviso nuevo flotando, con un botón «Ver»
 * que abre la pantalla donde se atiende (RF-16, DERCAS 0.9).
 */
@Component({
  selector: 'cw-marco',
  imports: [
    MatBadgeModule,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatSidenavModule,
    MatSnackBarModule,
    MatToolbarModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco.html',
  styleUrl: './marco.scss',
})
export class Marco {
  protected readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  protected readonly secciones = SECCIONES;
  protected readonly tiempoReal = inject(TiempoReal);
  protected readonly avisos = inject(AvisosEstado);
  private readonly avisosApi = inject(AvisosApi);
  private readonly flotante = inject(MatSnackBar);
  private readonly push = inject(PushWeb);

  constructor() {
    this.tiempoReal.iniciar();
    this.avisos.refrescar();
    this.push.iniciar();
    this.tiempoReal.avisosNuevos.pipe(takeUntilDestroyed()).subscribe((aviso) => this.mostrar(aviso));
    inject(DestroyRef).onDestroy(() => this.tiempoReal.detener());
  }

  /** Aviso flotante: título y mensaje con texto, nunca solo color, y «Ver» para atenderlo. */
  private mostrar(aviso: AvisoPanel): void {
    this.avisos.sumarUno();
    const flotante = this.flotante.open(`${aviso.titulo}: ${aviso.mensaje}`, 'Ver', {
      duration: DURACION_AVISO_MS,
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
      panelClass: 'aviso-flotante',
    });
    flotante.onAction().subscribe(() => {
      this.avisosApi.marcarLeido(aviso.id).subscribe({ next: () => this.avisos.refrescar(), error: () => undefined });
      void this.router.navigateByUrl(destinoDeAviso(aviso.tipo));
    });
  }

  /** Termina la sesión (RF-18): se descarta el token y se vuelve al inicio de sesión. */
  protected cerrarSesion(): void {
    // Antes de borrar el token: la baja del navegador necesita la sesión.
    this.push.darDeBaja();
    this.tiempoReal.detener();
    this.sesion.cerrar();
    void this.router.navigateByUrl(RUTA_INICIO_SESION);
  }
}
