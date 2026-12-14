import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { RUTA_INICIO_SESION } from '../core/interceptor-jwt';
import { Sesion } from '../core/sesion';
import { TiempoReal } from '../core/tiempo-real';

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
 */
@Component({
  selector: 'cw-marco',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatSidenavModule,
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

  constructor() {
    this.tiempoReal.iniciar();
    inject(DestroyRef).onDestroy(() => this.tiempoReal.detener());
  }

  /** Termina la sesión (RF-18): se descarta el token y se vuelve al inicio de sesión. */
  protected cerrarSesion(): void {
    this.tiempoReal.detener();
    this.sesion.cerrar();
    void this.router.navigateByUrl(RUTA_INICIO_SESION);
  }
}
