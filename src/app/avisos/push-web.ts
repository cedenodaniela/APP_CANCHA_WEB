import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AvisosApi, ConfiguracionPushWeb } from './avisos-api';

/** Archivo del service worker de FCM, en `public/`. */
export const SERVICE_WORKER_FCM = '/firebase-messaging-sw.js';

/**
 * - `cargando`: todavía no se sabe.
 * - `no-disponible`: el navegador no las soporta o el ambiente no tiene la configuración de Firebase.
 * - `sin-activar`: se pueden activar con el botón.
 * - `bloqueado`: el administrador negó el permiso; se cambia en la configuración del navegador.
 * - `activando`, `activo`, `error`.
 */
export type EstadoPushWeb = 'cargando' | 'no-disponible' | 'sin-activar' | 'bloqueado' | 'activando' | 'activo' | 'error';

/** Lo que el panel necesita del navegador y de Firebase; las pruebas lo reemplazan. */
export interface PlataformaPush {
  soportado(): boolean;
  permiso(): NotificationPermission;
  pedirPermiso(): Promise<NotificationPermission>;
  /** Registra el service worker y devuelve el token FCM de este navegador. */
  obtenerToken(config: ConfiguracionPushWeb): Promise<string>;
}

export const PLATAFORMA_PUSH = new InjectionToken<PlataformaPush>('PLATAFORMA_PUSH', {
  providedIn: 'root',
  factory: () => plataformaDelNavegador,
});

/**
 * Notificaciones del navegador con FCM web push (RF-16, DERCAS 0.9).
 *
 * Con el panel en segundo plano o cerrado, los avisos llegan como notificaciones del sistema; con el
 * panel visible, los muestra el aviso flotante y FCM no duplica. El permiso solo se pide con el botón,
 * nunca al abrir el panel. Si ya se dio antes, el token se registra solo en cada inicio de sesión.
 */
@Injectable({ providedIn: 'root' })
export class PushWeb {
  private readonly api = inject(AvisosApi);
  private readonly plataforma = inject(PLATAFORMA_PUSH);
  private config: ConfiguracionPushWeb | null = null;
  private token: string | null = null;
  private iniciado = false;

  readonly estado = signal<EstadoPushWeb>('cargando');

  /**
   * Al entrar al panel: averigua si se pueden usar y, si el permiso ya existe, registra el navegador.
   * Solo una vez por sesión, aunque lo llamen el marco y la bandeja.
   */
  iniciar(): void {
    if (this.iniciado) {
      return;
    }
    this.iniciado = true;
    if (!this.plataforma.soportado()) {
      this.estado.set('no-disponible');
      return;
    }
    this.api.configuracionPushWeb().subscribe({
      next: (config) => {
        if (!config.activa) {
          this.estado.set('no-disponible');
          return;
        }
        this.config = config;
        const permiso = this.plataforma.permiso();
        if (permiso === 'granted') {
          void this.registrar();
        } else {
          this.estado.set(permiso === 'denied' ? 'bloqueado' : 'sin-activar');
        }
      },
      error: () => this.estado.set('no-disponible'),
    });
  }

  /** Botón «Activar notificaciones del navegador». */
  async activar(): Promise<void> {
    if (!this.config) {
      return;
    }
    this.estado.set('activando');
    const permiso = await this.plataforma.pedirPermiso();
    if (permiso !== 'granted') {
      this.estado.set(permiso === 'denied' ? 'bloqueado' : 'sin-activar');
      return;
    }
    await this.registrar();
  }

  /**
   * Al cerrar sesión, antes de borrar el token de la sesión: el backend deja de mandarle a este
   * navegador los avisos de este usuario.
   */
  darDeBaja(): void {
    const token = this.token;
    this.token = null;
    this.config = null;
    this.iniciado = false;
    this.estado.set('cargando');
    if (token) {
      this.api.darDeBajaDispositivo(token).subscribe({ error: () => undefined });
    }
  }

  private async registrar(): Promise<void> {
    const config = this.config;
    if (!config) {
      return;
    }
    this.estado.set('activando');
    try {
      const token = await this.plataforma.obtenerToken(config);
      await firstValueFrom(this.api.registrarDispositivo(token));
      this.token = token;
      this.estado.set('activo');
    } catch {
      this.estado.set('error');
    }
  }
}

/** El navegador de verdad, con el SDK web de Firebase cargado solo cuando se usa. */
const plataformaDelNavegador: PlataformaPush = {
  soportado: () =>
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window,
  permiso: () => Notification.permission,
  pedirPermiso: () => Notification.requestPermission(),
  async obtenerToken(config) {
    const datos = {
      apiKey: config.apiKey ?? '',
      projectId: config.projectId ?? '',
      messagingSenderId: config.messagingSenderId ?? '',
      appId: config.appId ?? '',
    };
    // El service worker no ve la configuración de Angular: la recibe en la dirección con que se registra.
    const registro = await navigator.serviceWorker.register(
      `${SERVICE_WORKER_FCM}?${new URLSearchParams(datos).toString()}`,
      { scope: '/firebase-cloud-messaging-push-scope' },
    );
    const { getApps, initializeApp } = await import('firebase/app');
    const { getMessaging, getToken } = await import('firebase/messaging');
    const app = getApps().find((a) => a.name === 'canchapp') ?? initializeApp(datos, 'canchapp');
    return getToken(getMessaging(app), { vapidKey: config.vapidKey ?? '', serviceWorkerRegistration: registro });
  },
};
