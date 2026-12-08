import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Administrador, Configuracion, RespuestaInvitacion, SolicitudInvitacion } from './modelos';

/**
 * Configuración del complejo y cuentas de administrador en el backend (RF-03 y RF-22).
 *
 * La configuración usa el mismo endpoint que la app Android, con las mismas validaciones. El
 * estado de cada cuenta, si su invitación venció y si se puede desactivar los resuelve el backend.
 */
@Injectable({ providedIn: 'root' })
export class ConfiguracionApi {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  configuracion(): Observable<Configuracion> {
    return this.http.get<Configuracion>(`${this.api}/configuracion`);
  }

  /** Reemplaza la configuración completa. 400 `CONFIGURACION_INVALIDA` con el dato que falla. */
  guardarConfiguracion(configuracion: Configuracion): Observable<Configuracion> {
    return this.http.put<Configuracion>(`${this.api}/configuracion`, configuracion);
  }

  administradores(): Observable<Administrador[]> {
    return this.http.get<Administrador[]>(`${this.api}/administradores`);
  }

  /** 400 `DATOS_INVALIDOS`; 409 `CORREO_YA_REGISTRADO`. */
  invitar(solicitud: SolicitudInvitacion): Observable<RespuestaInvitacion> {
    return this.http.post<RespuestaInvitacion>(`${this.api}/administradores`, solicitud);
  }

  /** 409 `INVITACION_NO_APLICA` si la cuenta ya tiene contraseña o está desactivada. */
  reenviarInvitacion(id: number): Observable<RespuestaInvitacion> {
    return this.http.post<RespuestaInvitacion>(`${this.api}/administradores/${id}/invitacion`, {});
  }

  /** 409 `CUENTA_PROPIA` o `ULTIMO_ADMINISTRADOR`. */
  cambiarEstado(id: number, activo: boolean): Observable<Administrador> {
    return this.http.patch<Administrador>(`${this.api}/administradores/${id}/estado`, { activo });
  }
}
