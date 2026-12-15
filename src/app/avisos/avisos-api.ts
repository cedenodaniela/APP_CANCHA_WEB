import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AvisoPanel } from '../core/modelos';

/** Avisos por página en la bandeja. */
export const AVISOS_POR_PAGINA = 20;

/** `GET /api/v1/avisos`: una página, del más nuevo al más viejo, con cuántos faltan por leer. */
export interface PaginaAvisos {
  avisos: AvisoPanel[];
  pagina: number;
  tamano: number;
  total: number;
  noLeidos: number;
}

/**
 * `GET /api/v1/avisos/push-web`: configuración web pública de Firebase (DERCAS 0.9). No son secretos;
 * el backend la entrega para que no quede escrita en el panel. `activa = false` si el ambiente no tiene.
 */
export interface ConfiguracionPushWeb {
  activa: boolean;
  apiKey: string | null;
  projectId: string | null;
  messagingSenderId: string | null;
  appId: string | null;
  vapidKey: string | null;
}

/** Avisos del administrador en el panel (RF-16): los mismos endpoints que usa la app. */
@Injectable({ providedIn: 'root' })
export class AvisosApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  listar(pagina: number, tamano = AVISOS_POR_PAGINA): Observable<PaginaAvisos> {
    return this.http.get<PaginaAvisos>(`${this.base}/avisos`, { params: { pagina, tamano } });
  }

  noLeidos(): Observable<{ noLeidos: number }> {
    return this.http.get<{ noLeidos: number }>(`${this.base}/avisos/no-leidos`);
  }

  marcarLeido(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/avisos/${id}/leido`, null);
  }

  marcarTodosLeidos(): Observable<void> {
    return this.http.post<void>(`${this.base}/avisos/leidos`, null);
  }

  configuracionPushWeb(): Observable<ConfiguracionPushWeb> {
    return this.http.get<ConfiguracionPushWeb>(`${this.base}/avisos/push-web`);
  }

  /** Registra el token FCM de este navegador para recibir los avisos del usuario. */
  registrarDispositivo(token: string): Observable<void> {
    return this.http.post<void>(`${this.base}/dispositivos`, { token });
  }

  /** Al cerrar sesión: este navegador deja de recibir los avisos de ese usuario. */
  darDeBajaDispositivo(token: string): Observable<void> {
    return this.http.post<void>(`${this.base}/dispositivos/baja`, { token });
  }
}
