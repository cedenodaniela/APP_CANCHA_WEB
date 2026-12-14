import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { RespuestaLogin, Rol } from '../core/modelos';

/**
 * `GET /api/v1/usuarios/me` (RF-24). Para el administrador `cliente` llega en `null`: el saldo, las
 * inasistencias y el pago en efectivo son solo del cliente, así que el panel no los modela.
 */
export interface Perfil {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string | null;
  rol: Rol;
  /** «AAAA-MM-DD» en que se creó la cuenta. */
  cuentaCreadaEl: string;
}

/** Lo que el usuario puede editar de su cuenta; el correo no (RF-24). */
export interface ActualizacionPerfil {
  nombre: string;
  apellido: string;
  telefono: string;
}

/** «Mi perfil» del administrador en el panel (RF-24, pantalla 19): los mismos endpoints de la app. */
@Injectable({ providedIn: 'root' })
export class PerfilApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/usuarios/me`;

  perfil(): Observable<Perfil> {
    return this.http.get<Perfil>(this.base);
  }

  /** 400 `DATOS_INVALIDOS` con las mismas validaciones del registro (RF-01). */
  actualizar(datos: ActualizacionPerfil): Observable<Perfil> {
    return this.http.patch<Perfil>(this.base, datos);
  }

  /**
   * Cambia la contraseña y cierra las sesiones de los otros dispositivos (DERCAS 0.8): el token actual
   * también deja de servir, así que el backend responde uno nuevo con el mismo cuerpo que el login.
   * 400 `CONTRASENA_ACTUAL_INCORRECTA` si la actual no es la correcta (no es un 401: la sesión sigue
   * abierta) o `DATOS_INVALIDOS` si la nueva no cumple las reglas del registro.
   */
  cambiarContrasena(actual: string, nueva: string): Observable<RespuestaLogin> {
    return this.http.put<RespuestaLogin>(`${this.base}/contrasena`, { actual, nueva });
  }
}
