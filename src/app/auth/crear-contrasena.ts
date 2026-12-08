import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthApi } from '../core/auth-api';
import { mensajeDe } from '../core/errores';
import { RUTA_INICIO_SESION } from '../core/interceptor-jwt';
import { Aviso } from '../shared/aviso';

/** Comparar las dos contraseñas es ayuda de escritura, no una regla: el largo mínimo lo explica el backend. */
export const NO_COINCIDEN = 'Las contraseñas no coinciden.';
export const ENLACE_INCOMPLETO = 'El enlace está incompleto. Ábrelo otra vez desde el correo de invitación.';

/**
 * Página a la que lleva el correo de invitación de un administrador (RF-22). La persona crea
 * aquí su contraseña con el mismo mecanismo de RF-02: el enlace sirve una vez y vence a los
 * 30 minutos. El token se quita de la barra de direcciones apenas se lee, para que no quede en
 * el historial del navegador.
 */
@Component({
  selector: 'cw-crear-contrasena',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './crear-contrasena.html',
  styleUrls: ['./inicio-sesion.scss', './crear-contrasena.scss'],
})
export class CrearContrasena {
  private readonly auth = inject(AuthApi);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  protected readonly rutaInicioSesion = RUTA_INICIO_SESION;
  protected readonly formulario = inject(NonNullableFormBuilder).group({ password: '', confirmacion: '' });
  protected readonly enviando = signal(false);
  protected readonly creada = signal(false);
  protected readonly visible = signal(false);
  protected readonly error = signal<string | null>(this.token ? null : ENLACE_INCOMPLETO);
  protected readonly sinToken = !this.token;

  constructor() {
    if (this.token) {
      inject(Location).replaceState('/crear-contrasena');
    }
    this.formulario.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.sinToken) {
        this.error.set(null);
      }
    });
  }

  protected alternarVisible(): void {
    this.visible.update((v) => !v);
  }

  protected crear(): void {
    if (this.enviando() || !this.token) {
      return;
    }
    const { password, confirmacion } = this.formulario.getRawValue();
    if (password !== confirmacion) {
      this.error.set(NO_COINCIDEN);
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.formulario.disable({ emitEvent: false });
    this.auth.crearContrasena(this.token, password).subscribe({
      next: () => {
        this.enviando.set(false);
        this.creada.set(true);
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        this.formulario.enable({ emitEvent: false });
        this.error.set(mensajeDe(error));
      },
    });
  }
}
