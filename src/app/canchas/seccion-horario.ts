import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { mensajeDe } from '../core/errores';
import { Aviso } from '../shared/aviso';
import { CanchasApi } from './canchas-api';
import { DIAS, DiaHorario, HORAS, NOMBRE_DIA } from './modelos';

/**
 * Pestaña «Horario» de la pantalla 15 (RF-21 con las reglas de RF-05): apertura y cierre por
 * día de la semana. Que la apertura sea antes del cierre lo valida el backend.
 */
@Component({
  selector: 'cw-seccion-horario',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatSlideToggleModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seccion-horario.html',
  styleUrls: ['../shared/estilos-seccion.scss', './seccion-horario.scss'],
})
export class SeccionHorario implements OnInit {
  private readonly api = inject(CanchasApi);

  protected readonly horas = HORAS;
  protected readonly nombreDia = NOMBRE_DIA;
  protected readonly dias = signal<DiaHorario[]>([]);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);

  ngOnInit(): void {
    this.api.horario().subscribe({
      next: (horario) => {
        this.dias.set(ordenar(horario.dias));
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }

  protected cambiar(dia: DiaHorario, cambio: Partial<DiaHorario>): void {
    this.exito.set(null);
    this.dias.update((lista) =>
      lista.map((d) => {
        if (d.dia !== dia.dia) {
          return d;
        }
        const nuevo = { ...d, ...cambio };
        // Al abrir un día cerrado se propone el horario habitual del complejo.
        if (cambio.abierto && !d.apertura && !d.cierre) {
          return { ...nuevo, apertura: '10:00', cierre: '24:00' };
        }
        return nuevo;
      }),
    );
  }

  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.exito.set(null);
    const dias = this.dias().map((d) =>
      d.abierto ? d : { dia: d.dia, abierto: false, apertura: null, cierre: null },
    );
    this.api.guardarHorario({ dias }).subscribe({
      next: (horario) => {
        this.dias.set(ordenar(horario.dias));
        this.guardando.set(false);
        this.exito.set('Se guardó el horario de atención.');
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}

function ordenar(dias: DiaHorario[]): DiaHorario[] {
  return [...dias].sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia));
}
