import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { RespuestaLogin, UsuarioSesion } from './modelos';

/** Endpoints de autenticación del backend, los mismos que usa la app Android (RF-01, RF-18). */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/auth`;

  iniciarSesion(email: string, password: string): Observable<RespuestaLogin> {
    return this.http.post<RespuestaLogin>(`${this.base}/login`, { email, password });
  }

  /**
   * Crea la contraseña con el token del enlace de invitación (RF-22), el mismo mecanismo de la
   * recuperación de RF-02. Es público: quien lo usa todavía no puede iniciar sesión.
   * 400 `ENLACE_INVALIDO` si el enlace ya se usó o venció; 400 `DATOS_INVALIDOS` si la
   * contraseña no cumple las reglas del registro.
   */
  crearContrasena(token: string, password: string): Observable<void> {
    return this.http.post<void>(`${this.base}/recuperacion/restablecer`, { token, password });
  }

  /** Valida el token con el backend: 401 si falta, es inválido o venció. */
  sesion(): Observable<UsuarioSesion> {
    return this.http.get<UsuarioSesion>(`${this.base}/sesion`);
  }
}
