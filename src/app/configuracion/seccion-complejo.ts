import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { ConfiguracionApi } from './configuracion-api';
import { Configuracion, TIPOS_CUENTA, TipoCuenta } from './modelos';

/**
 * Pestaña «Complejo» de la pantalla 16 (RF-22 con las validaciones de RF-03): datos del
 * complejo, datos bancarios y políticas de reserva. Son los mismos campos y textos de Ajustes
 * en la app Android. El formulario no valida rangos: si un valor no sirve, lo dice el backend.
 */
@Component({
  selector: 'cw-seccion-complejo',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seccion-complejo.html',
  styleUrls: ['../shared/estilos-seccion.scss', './seccion-complejo.scss'],
})
export class SeccionComplejo implements OnInit {
  private readonly api = inject(ConfiguracionApi);

  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly tiposCuenta = TIPOS_CUENTA;
  protected readonly formulario = this.fb.group({
    complejo: this.fb.group({ nombre: '', direccion: '', telefono: '' }),
    datosBancarios: this.fb.group({
      banco: '',
      tipoCuenta: 'AHORROS' as TipoCuenta,
      numeroCuenta: '',
      titular: '',
    }),
    politica: this.fb.group({
      minutosExpiracion: null as number | null,
      horasPlazoCancelacion: null as number | null,
      maxReservasEfectivo: null as number | null,
      diasAnticipacion: null as number | null,
      limitarTrasInasistencia: false,
    }),
  });

  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);

  constructor() {
    // El aviso de «Cambios guardados» se quita en cuanto se edita algo otra vez.
    this.formulario.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.exito.set(null));
  }

  ngOnInit(): void {
    this.api.configuracion().subscribe({
      next: (configuracion) => {
        this.llenar(configuracion);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }

  protected guardar(): void {
    if (this.guardando() || this.cargando()) {
      return;
    }
    const valores = this.formulario.getRawValue();
    const configuracion: Configuracion = {
      complejo: {
        nombre: valores.complejo.nombre.trim(),
        direccion: valores.complejo.direccion.trim(),
        telefono: valores.complejo.telefono.trim(),
      },
      datosBancarios: {
        banco: valores.datosBancarios.banco.trim(),
        tipoCuenta: valores.datosBancarios.tipoCuenta,
        numeroCuenta: valores.datosBancarios.numeroCuenta.trim(),
        titular: valores.datosBancarios.titular.trim(),
      },
      politica: valores.politica,
    };

    this.guardando.set(true);
    this.error.set(null);
    this.exito.set(null);
    this.formulario.disable({ emitEvent: false });
    this.api.guardarConfiguracion(configuracion).subscribe({
      next: (guardada) => {
        this.llenar(guardada);
        this.terminar();
        this.exito.set('Cambios guardados. Las políticas aplican a las reservas nuevas.');
      },
      error: (error: unknown) => {
        this.terminar();
        this.error.set(mensajeDe(error));
      },
    });
  }

  private llenar(configuracion: Configuracion): void {
    this.formulario.setValue(
      {
        complejo: configuracion.complejo,
        datosBancarios: configuracion.datosBancarios,
        politica: configuracion.politica,
      },
      { emitEvent: false },
    );
  }

  private terminar(): void {
    this.guardando.set(false);
    this.formulario.enable({ emitEvent: false });
  }
}
