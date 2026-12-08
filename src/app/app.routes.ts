import { Routes } from '@angular/router';
import { guardAdministrador, guardSinSesion } from './core/guard-administrador';

/** Todas las pantallas del panel, salvo el inicio de sesión, exigen un administrador (RF-18). */
export const routes: Routes = [
  {
    path: 'iniciar-sesion',
    title: 'Inicia sesión · CanchApp',
    canActivate: [guardSinSesion],
    loadComponent: () => import('./auth/inicio-sesion').then((m) => m.InicioSesion),
  },
  {
    path: '',
    canActivate: [guardAdministrador],
    loadComponent: () => import('./marco/marco').then((m) => m.Marco),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tablero' },
      {
        path: 'tablero',
        title: 'Tablero · CanchApp',
        loadComponent: () => import('./tablero/tablero').then((m) => m.Tablero),
      },
      {
        path: 'comprobantes',
        title: 'Comprobantes · CanchApp',
        loadComponent: () => import('./comprobantes/comprobantes-pagina').then((m) => m.ComprobantesPagina),
      },
      {
        path: 'canchas',
        title: 'Canchas y tarifas · CanchApp',
        loadComponent: () => import('./canchas/canchas-pagina').then((m) => m.CanchasPagina),
      },
    ],
  },
  { path: '**', redirectTo: 'tablero' },
];
