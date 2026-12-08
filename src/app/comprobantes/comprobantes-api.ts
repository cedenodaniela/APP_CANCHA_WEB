import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ComprobantePendiente, FiltroHistorial, PaginaComprobantes, Verificacion } from './modelos';

/** Comprobantes por página del historial: nunca se carga la lista completa (RNF-11). */
export const COMPROBANTES_POR_PAGINA = 20;

/**
 * Verificación de comprobantes en el backend (RF-09, RF-20). Los mismos endpoints que usa la
 * app Android: aprobar y rechazar siguen las mismas reglas, y el rechazo exige un motivo.
 */
@Injectable({ providedIn: 'root' })
export class ComprobantesApi {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Los que esperan revisión: primero los que pidieron cancelar, luego del más antiguo al más reciente. */
  pendientes(): Observable<ComprobantePendiente[]> {
    return this.http.get<ComprobantePendiente[]>(`${this.api}/comprobantes/pendientes`);
  }

  /** Historial del más reciente al más antiguo, paginado en el backend. */
  historial(filtro: FiltroHistorial, pagina: number, tamano = COMPROBANTES_POR_PAGINA): Observable<PaginaComprobantes> {
    return this.http.get<PaginaComprobantes>(`${this.api}/comprobantes`, {
      params: { estado: filtro, pagina, tamano },
    });
  }

  /** La imagen pide sesión (RNF-03): se descarga con el token y se muestra como `blob:`. */
  imagen(reservaId: number): Observable<Blob> {
    return this.http.get(`${this.api}/reservas/${reservaId}/comprobante`, { responseType: 'blob' });
  }

  aprobar(reservaId: number): Observable<Verificacion> {
    return this.http.post<Verificacion>(`${this.api}/reservas/${reservaId}/aprobar`, null);
  }

  /** 400 si falta el motivo o es muy largo (RN-06). */
  rechazar(reservaId: number, motivo: string): Observable<Verificacion> {
    return this.http.post<Verificacion>(`${this.api}/reservas/${reservaId}/rechazar`, { motivo });
  }
}
