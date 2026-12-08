import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { codigoDe, mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { confirmar } from '../shared/dialogo-confirmacion';
import { CanchasApi } from './canchas-api';
import { DialogoCancha } from './dialogo-cancha';
import { FotoCancha } from './foto-cancha';
import { Cancha, RESERVAS_ACTIVAS } from './modelos';

/** Formatos y tamaño que acepta el backend para la foto (RF-04). Aquí solo evitan un envío inútil. */
const FORMATOS_FOTO = ['image/jpeg', 'image/png'];
const MAXIMO_FOTO = 5 * 1024 * 1024;

/**
 * Pestaña «Canchas» de la pantalla 15 (RF-21 con las reglas de RF-04).
 *
 * Desactivar una cancha con reservas activas se confirma (RF-04): el backend responde
 * `RESERVAS_ACTIVAS` con cuántas son, y el panel muestra ese mensaje antes de volver a enviar
 * con `confirmar`, igual que la app.
 */
@Component({
  selector: 'cw-seccion-canchas',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTableModule, MatTooltipModule, Aviso, FotoCancha],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seccion-canchas.html',
  styleUrl: '../shared/estilos-seccion.scss',
})
export class SeccionCanchas implements OnInit {
  private readonly api = inject(CanchasApi);
  private readonly dialogo = inject(MatDialog);

  protected readonly columnas = ['foto', 'nombre', 'cesped', 'medidas', 'estado', 'acciones'];
  protected readonly canchas = signal<Cancha[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);
  /** Id de la cancha con una acción en curso, para no repetirla. */
  protected readonly ocupada = signal<number | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.canchas().subscribe({
      next: (canchas) => {
        this.canchas.set(canchas);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }

  protected abrirFormulario(cancha: Cancha | null = null): void {
    this.dialogo
      .open(DialogoCancha, { data: cancha, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((guardada: Cancha | undefined) => {
        if (guardada) {
          this.reemplazar(guardada);
          this.avisar(cancha ? `Se guardaron los cambios de ${guardada.nombre}.` : `Se creó ${guardada.nombre}.`);
        }
      });
  }

  protected activar(cancha: Cancha): void {
    this.enviarEstado(cancha, true, false);
  }

  /** Sin reservas activas se desactiva al instante (se puede revertir); con reservas, se confirma. */
  protected desactivar(cancha: Cancha): void {
    this.enviarEstado(cancha, false, false);
  }

  protected elegirFoto(cancha: Cancha, entrada: HTMLInputElement): void {
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) {
      return;
    }
    if (!FORMATOS_FOTO.includes(archivo.type) || archivo.size > MAXIMO_FOTO) {
      this.error.set('La foto debe ser JPG o PNG y pesar hasta 5 MB.');
      return;
    }
    this.ocupada.set(cancha.id);
    this.error.set(null);
    this.api.subirFoto(cancha.id, archivo).subscribe({
      next: (actualizada) => {
        this.ocupada.set(null);
        this.reemplazar(actualizada);
        this.avisar(`Se actualizó la foto de ${actualizada.nombre}.`);
      },
      error: (error: unknown) => this.fallar(error),
    });
  }

  private enviarEstado(cancha: Cancha, activa: boolean, confirmado: boolean): void {
    this.ocupada.set(cancha.id);
    this.error.set(null);
    this.api.cambiarEstado(cancha.id, activa, confirmado).subscribe({
      next: (actualizada) => {
        this.ocupada.set(null);
        this.reemplazar(actualizada);
        this.avisar(`${actualizada.nombre} quedó ${actualizada.activa ? 'activa' : 'inactiva'}.`);
      },
      error: (error: unknown) => {
        if (!confirmado && codigoDe(error) === RESERVAS_ACTIVAS) {
          this.ocupada.set(null);
          confirmar(this.dialogo, {
            titulo: `${cancha.nombre} tiene reservas activas`,
            mensaje: mensajeDe(error),
            confirmar: 'Desactivar de todos modos',
            destructiva: true,
          }).subscribe((si) => si && this.enviarEstado(cancha, activa, true));
          return;
        }
        this.fallar(error);
      },
    });
  }

  private reemplazar(cancha: Cancha): void {
    this.canchas.update((lista) =>
      lista.some((c) => c.id === cancha.id) ? lista.map((c) => (c.id === cancha.id ? cancha : c)) : [...lista, cancha],
    );
  }

  private avisar(texto: string): void {
    this.error.set(null);
    this.exito.set(texto);
  }

  private fallar(error: unknown): void {
    this.ocupada.set(null);
    this.exito.set(null);
    this.error.set(mensajeDe(error));
  }
}
