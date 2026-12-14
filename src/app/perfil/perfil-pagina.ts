import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NO_COINCIDEN } from '../auth/crear-contrasena';
import { mensajeDe } from '../core/errores';
import { Sesion } from '../core/sesion';
import { mesYAnio } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { Perfil, PerfilApi } from './perfil-api';

/**
 * «Mi perfil» del administrador en el panel (RF-24, pantalla 19, DERCAS 0.7): sus datos, la edición
 * de nombre, apellido y teléfono, y el cambio de contraseña con la actual. Es la misma pantalla de
 * la app, sin la sección del cliente. Cambiar la contraseña cierra las otras sesiones y deja esta abierta
 * con el token nuevo que responde el backend (DERCAS 0.8). Las validaciones de los datos y de la contraseña las hace el
 * backend; aquí solo se comprueba que la nueva contraseña se escribió igual dos veces.
 */
@Component({
  selector: 'cw-perfil-pagina',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './perfil-pagina.html',
  styleUrl: './perfil-pagina.scss',
})
export class PerfilPagina implements OnInit {
  private readonly api = inject(PerfilApi);
  private readonly sesion = inject(Sesion);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly datos = this.fb.group({ nombre: '', apellido: '', telefono: '' });
  protected readonly contrasena = this.fb.group({ actual: '', nueva: '', confirmacion: '' });

  protected readonly perfil = signal<Perfil | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);

  protected readonly guardando = signal(false);
  protected readonly errorDatos = signal<string | null>(null);
  protected readonly exitoDatos = signal<string | null>(null);

  protected readonly cambiando = signal(false);
  protected readonly visible = signal(false);
  protected readonly errorContrasena = signal<string | null>(null);
  protected readonly exitoContrasena = signal<string | null>(null);

  constructor() {
    // Los avisos se quitan en cuanto se vuelve a escribir.
    this.datos.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.exitoDatos.set(null);
      this.errorDatos.set(null);
    });
    this.contrasena.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.exitoContrasena.set(null);
      this.errorContrasena.set(null);
    });
  }

  ngOnInit(): void {
    this.api.perfil().subscribe({
      next: (perfil) => {
        this.mostrar(perfil);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeDe(error));
      },
    });
  }

  /** «Administrador desde diciembre de 2026». */
  protected desde(perfil: Perfil): string {
    return `${perfil.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Cliente'} desde ${mesYAnio(perfil.cuentaCreadaEl)}`;
  }

  protected guardarDatos(): void {
    if (this.guardando()) {
      return;
    }
    const { nombre, apellido, telefono } = this.datos.getRawValue();
    this.guardando.set(true);
    this.errorDatos.set(null);
    this.datos.disable({ emitEvent: false });
    this.api.actualizar({ nombre: nombre.trim(), apellido: apellido.trim(), telefono: telefono.trim() }).subscribe({
      next: (perfil) => {
        this.mostrar(perfil);
        this.sesion.actualizarNombre(perfil.nombre);
        this.guardando.set(false);
        this.datos.enable({ emitEvent: false });
        this.exitoDatos.set('Tus datos se guardaron.');
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.datos.enable({ emitEvent: false });
        this.errorDatos.set(mensajeDe(error));
      },
    });
  }

  protected alternarVisible(): void {
    this.visible.update((v) => !v);
  }

  protected cambiarContrasena(): void {
    if (this.cambiando()) {
      return;
    }
    const { actual, nueva, confirmacion } = this.contrasena.getRawValue();
    if (nueva !== confirmacion) {
      this.errorContrasena.set(NO_COINCIDEN);
      return;
    }
    this.cambiando.set(true);
    this.errorContrasena.set(null);
    this.contrasena.disable({ emitEvent: false });
    this.api.cambiarContrasena(actual, nueva).subscribe({
      next: (sesionNueva) => {
        // El token anterior ya no sirve: se sigue con el nuevo, sin volver a iniciar sesión.
        this.sesion.guardar(sesionNueva);
        this.cambiando.set(false);
        this.contrasena.enable({ emitEvent: false });
        this.contrasena.reset({ actual: '', nueva: '', confirmacion: '' }, { emitEvent: false });
        this.visible.set(false);
        this.exitoContrasena.set('Tu contraseña cambió. Se cerraron las sesiones abiertas en otros dispositivos.');
      },
      error: (error: unknown) => {
        this.cambiando.set(false);
        this.contrasena.enable({ emitEvent: false });
        this.errorContrasena.set(mensajeDe(error));
      },
    });
  }

  private mostrar(perfil: Perfil): void {
    this.perfil.set(perfil);
    this.datos.setValue(
      { nombre: perfil.nombre, apellido: perfil.apellido, telefono: perfil.telefono ?? '' },
      { emitEvent: false },
    );
  }
}
