import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AgendaSemanal, Tablero } from './modelos';

/** Tablero, agenda semanal, cancelación y cobro en efectivo desde el panel (RF-19, RF-10). */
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

  /** CONFIRMADA → PAGADA, o POR_CERRAR → COMPLETADA. 409 `TRANSICION_INVALIDA` o `RESERVA_MODIFICADA` si alguien ya la cambió. */
  registrarPagoEfectivo(reservaId: number): Observable<{ reservaId: number; estado: string }> {
    return this.http.post<{ reservaId: number; estado: string }>(`${this.api}/reservas/${reservaId}/pago-efectivo`, {});
  }

  /** CONFIRMADA o POR_CERRAR → NO_ASISTIO (RN-08). Los mismos 409 que el pago y `PARTIDO_NO_INICIA` antes de la hora de inicio. */
  marcarInasistencia(reservaId: number): Observable<{ reservaId: number; estado: string }> {
    return this.http.post<{ reservaId: number; estado: string }>(`${this.api}/reservas/${reservaId}/inasistencia`, {});
  }
}
