import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AgendaSemanal, Tablero } from './modelos';

/** Tablero, agenda semanal y cancelación desde el panel (RF-19). */
@Injectable({ providedIn: 'root' })
export class TableroApi {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Sin fecha, el backend usa hoy en el complejo. */
  tablero(): Observable<Tablero> {
    return this.http.get<Tablero>(`${this.api}/tablero`);
  }

  /** La semana de lunes a domingo que contiene `fecha` («AAAA-MM-DD»); sin ella, la de hoy. */
  semana(fecha?: string): Observable<AgendaSemanal> {
    const params = fecha ? new HttpParams().set('fecha', fecha) : undefined;
    return this.http.get<AgendaSemanal>(`${this.api}/agenda/semana`, { params });
  }

  /** 409 `FUERA_DE_PLAZO`, `RESERVA_EN_VERIFICACION` o `TRANSICION_INVALIDA`. */
  cancelar(reservaId: number): Observable<{ reservaId: number; estado: string; saldoAcreditado: string }> {
    return this.http.post<{ reservaId: number; estado: string; saldoAcreditado: string }>(
      `${this.api}/agenda/reservas/${reservaId}/cancelar`,
      {},
    );
  }
}
