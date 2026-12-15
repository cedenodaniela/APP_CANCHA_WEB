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
    // Pública: la abre un administrador invitado, que todavía no tiene contraseña (RF-22).
    path: 'crear-contrasena',
    title: 'Crea tu contraseña · CanchApp',
    loadComponent: () => import('./auth/crear-contrasena').then((m) => m.CrearContrasena),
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
      {
        path: 'reportes',
        title: 'Reportes · CanchApp',
        loadComponent: () => import('./reportes/reportes-pagina').then((m) => m.ReportesPagina),
      },
      {
        path: 'avisos',
        title: 'Avisos · CanchApp',
        loadComponent: () => import('./avisos/avisos-pagina').then((m) => m.AvisosPagina),
      },
      {
        path: 'perfil',
        title: 'Mi perfil · CanchApp',
        loadComponent: () => import('./perfil/perfil-pagina').then((m) => m.PerfilPagina),
      },
      {
        path: 'configuracion',
        title: 'Configuración · CanchApp',
        loadComponent: () => import('./configuracion/configuracion-pagina').then((m) => m.ConfiguracionPagina),
      },
    ],
  },
  { path: '**', redirectTo: 'tablero' },
];
