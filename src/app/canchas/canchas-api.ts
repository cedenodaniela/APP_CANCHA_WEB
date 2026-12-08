import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Bloqueo,
  Cancha,
  Horario,
  SolicitudBloqueo,
  SolicitudCancha,
  SolicitudTarifa,
  Tarifa,
} from './modelos';

/**
 * Canchas, horario, tarifas y bloqueos en el backend (RF-04, RF-05 y RF-21).
 *
 * Son los mismos endpoints que usa la app Android: el panel no repite ninguna regla. Si un
 * dato no es válido, una tarifa se superpone o hay reservas activas, lo dice el backend.
 */
@Injectable({ providedIn: 'root' })
export class CanchasApi {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** El administrador recibe todas las canchas, también las inactivas. */
  canchas(): Observable<Cancha[]> {
    return this.http.get<Cancha[]>(`${this.api}/canchas`);
  }

  /** 400 `CANCHA_INVALIDA`; 409 `CANCHA_REPETIDA`. */
  crearCancha(solicitud: SolicitudCancha): Observable<Cancha> {
    return this.http.post<Cancha>(`${this.api}/canchas`, solicitud);
  }

  editarCancha(id: number, solicitud: SolicitudCancha): Observable<Cancha> {
    return this.http.put<Cancha>(`${this.api}/canchas/${id}`, solicitud);
  }

  /** 409 `RESERVAS_ACTIVAS` si se desactiva sin `confirmar` y la cancha tiene reservas activas. */
  cambiarEstado(id: number, activa: boolean, confirmar = false): Observable<Cancha> {
    return this.http.patch<Cancha>(`${this.api}/canchas/${id}/estado`, { activa, confirmar });
  }

  /** JPG o PNG de hasta 5 MB en la parte `foto`; el backend la guarda como WebP (RF-04). */
  subirFoto(id: number, archivo: File): Observable<Cancha> {
    const datos = new FormData();
    datos.append('foto', archivo, archivo.name);
    return this.http.put<Cancha>(`${this.api}/canchas/${id}/foto`, datos);
  }

  /**
   * La foto pide sesión (RNF-03), así que se descarga con el token y se muestra como
   * `blob:`. `version` evita que el navegador muestre una foto anterior.
   */
  foto(id: number, version: number): Observable<Blob> {
    return this.http.get(`${this.api}/canchas/${id}/foto`, { params: { v: version }, responseType: 'blob' });
  }

  horario(): Observable<Horario> {
    return this.http.get<Horario>(`${this.api}/horario`);
  }

  /** 400 `HORARIO_INVALIDO` si un día no es válido. */
  guardarHorario(horario: Horario): Observable<Horario> {
    return this.http.put<Horario>(`${this.api}/horario`, horario);
  }

  tarifas(): Observable<Tarifa[]> {
    return this.http.get<Tarifa[]>(`${this.api}/tarifas`);
  }

  /** 409 `TARIFA_SUPERPUESTA` si se cruza con otra tarifa. */
  crearTarifa(solicitud: SolicitudTarifa): Observable<Tarifa> {
    return this.http.post<Tarifa>(`${this.api}/tarifas`, solicitud);
  }

  editarTarifa(id: number, solicitud: SolicitudTarifa): Observable<Tarifa> {
    return this.http.put<Tarifa>(`${this.api}/tarifas/${id}`, solicitud);
  }

  eliminarTarifa(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/tarifas/${id}`);
  }

  /** Los bloqueos de hoy en adelante. */
  bloqueos(): Observable<Bloqueo[]> {
    return this.http.get<Bloqueo[]>(`${this.api}/bloqueos`);
  }

  /** 409 `RESERVAS_ACTIVAS` si el horario tiene reservas activas y no se confirmó. */
  crearBloqueo(solicitud: SolicitudBloqueo): Observable<Bloqueo> {
    return this.http.post<Bloqueo>(`${this.api}/bloqueos`, solicitud);
  }

  eliminarBloqueo(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/bloqueos/${id}`);
  }
}
