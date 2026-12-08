import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Reporte } from './modelos';

/** Reportes de RF-17 y su exportación a CSV (RF-23). */
@Injectable({ providedIn: 'root' })
export class ReportesApi {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** 400 si el rango no sirve; el backend limita el rango a 92 días. */
  reporte(desde: string, hasta: string): Observable<Reporte> {
    return this.http.get<Reporte>(`${this.api}/reportes`, { params: this.rango(desde, hasta) });
  }

  /**
   * El CSV lo genera el backend con el mismo filtro, para que tenga los mismos valores que la pantalla
   * (RF-23). Se pide con sesión, por eso se descarga como `Blob` y no con un enlace directo.
   */
  csv(desde: string, hasta: string): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/reportes/csv`, {
      params: this.rango(desde, hasta),
      responseType: 'blob',
      observe: 'response',
    });
  }

  private rango(desde: string, hasta: string): HttpParams {
    return new HttpParams().set('desde', desde).set('hasta', hasta);
  }
}

/** El nombre que propone el backend en `Content-Disposition`, o uno armado con el rango. */
export function nombreDelArchivo(respuesta: HttpResponse<Blob>, desde: string, hasta: string): string {
  const cabecera = respuesta.headers.get('Content-Disposition') ?? '';
  const nombre = /filename="?([^";]+)"?/i.exec(cabecera)?.[1];
  return nombre ?? `reporte-canchapp-${desde}-a-${hasta}.csv`;
}
