import { ChangeDetectionStrategy, Component, computed, inject, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { mensajeDe } from '../core/errores';
import { TiempoReal } from '../core/tiempo-real';
import { diaDeSemana, hoyEnElComplejo, rangoLegible, sumarDias } from '../core/zona-horaria';
import { Aviso } from '../shared/aviso';
import { DialogoReserva, ResultadoDialogoReserva } from './dialogo-reserva';
import {
  aHora,
  aMinutos,
  AgendaSemanal as Semana,
  CanchaSemana,
  DiaSemana,
  ESTADO_RESERVA,
  ReservaSemana,
} from './modelos';
import { TableroApi } from './tablero-api';

/** Filas de encabezado de la grilla: el día y, debajo, la cancha. */
const FILAS_ENCABEZADO = 2;
/** Columna de las horas, a la izquierda. */
const ANCHO_HORAS = 64;
/** Alto de una fila: una reserva de un solo bloque muestra estado, horario y cliente. */
const ALTO_FILA = 64;

/** Una columna de la grilla: un día en una cancha. */
interface Columna {
  dia: DiaSemana;
  cancha: CanchaSemana;
  /** Primera columna de su día: lleva el borde que separa los días. */
  inicioDeDia: boolean;
}

/** Algo que ocupa una o más filas de una columna. */
interface Pieza {
  clave: string;
  tipo: 'reserva' | 'bloqueo' | 'cerrado';
  columna: number;
  fila: number;
  filas: number;
  reserva?: ReservaSemana;
  texto: string;
  detalle: string;
}

/**
 * Agenda semanal de la pantalla 13 (RF-19): lunes a domingo, una columna por día y cancha, una fila
 * por bloque de reserva. La duración del bloque, el horario de cada día y si una reserva se puede
 * cancelar llegan del backend; aquí solo se ubican en la grilla.
 */
@Component({
  selector: 'cw-agenda-semanal',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTooltipModule,
    Aviso,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agenda-semanal.html',
  styleUrl: './agenda-semanal.scss',
})
export class AgendaSemanal implements OnInit {
  private readonly api = inject(TableroApi);
  private readonly dialogo = inject(MatDialog);

  /** Se cancelaron reservas: el tablero vuelve a cargar sus indicadores. */
  readonly cambio = output<void>();

  protected readonly semana = signal<Semana | null>(null);
  protected readonly fecha = signal(hoyEnElComplejo());
  protected readonly canchaId = signal<number | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);

  protected readonly rango = computed(() => {
    const s = this.semana();
    return s ? rangoLegible(s.desde, s.hasta) : '';
  });
  protected readonly esEstaSemana = computed(() => {
    const s = this.semana();
    const hoy = hoyEnElComplejo();
    return !!s && s.desde <= hoy && hoy <= s.hasta;
  });

  protected readonly canchasVisibles = computed(() => {
    const s = this.semana();
    const id = this.canchaId();
    return s ? s.canchas.filter((c) => id === null || c.id === id) : [];
  });

  protected readonly columnas = computed<Columna[]>(() => {
    const s = this.semana();
    const canchas = this.canchasVisibles();
    return s ? s.dias.flatMap((dia) => canchas.map((cancha, i) => ({ dia, cancha, inicioDeDia: i === 0 }))) : [];
  });

  /** Minuto de inicio de cada fila: del primer horario de apertura al último cierre de la semana. */
  protected readonly filas = computed<number[]>(() => {
    const s = this.semana();
    const abiertos = s?.dias.filter((d) => d.abierto && d.apertura && d.cierre) ?? [];
    if (!s || abiertos.length === 0) {
      return [];
    }
    const desde = Math.min(...abiertos.map((d) => aMinutos(d.apertura!)));
    const hasta = Math.max(...abiertos.map((d) => aMinutos(d.cierre!)));
    const filas: number[] = [];
    for (let m = desde; m < hasta; m += s.minutosBloque) {
      filas.push(m);
    }
    return filas;
  });

  /** Ancho mínimo de una columna: más angosta si cada día muestra varias canchas. */
  private readonly anchoColumna = computed(() => (this.canchasVisibles().length > 1 ? 92 : 120));
  protected readonly plantillaColumnas = computed(
    () => `${ANCHO_HORAS}px repeat(${this.columnas().length}, minmax(${this.anchoColumna()}px, 1fr))`,
  );
  /** La grilla ocupa la tarjeta y, si no cabe, se desplaza dentro de ella (RNF-11). */
  protected readonly anchoMinimo = computed(() => ANCHO_HORAS + this.columnas().length * this.anchoColumna());
  protected readonly plantillaFilas = computed(() => `auto auto repeat(${this.filas().length}, ${ALTO_FILA}px)`);

  protected readonly piezas = computed<Pieza[]>(() => {
    const s = this.semana();
    const filas = this.filas();
    if (!s || filas.length === 0) {
      return [];
    }
    const primera = filas[0];
    const paso = s.minutosBloque;
    const ubicar = (inicio: string, fin: string) => ({
      fila: FILAS_ENCABEZADO + 1 + Math.max(0, (aMinutos(inicio) - primera) / paso),
      filas: Math.max(1, (Math.min(aMinutos(fin), primera + filas.length * paso) - Math.max(aMinutos(inicio), primera)) / paso),
    });
    const piezas: Pieza[] = [];
    this.columnas().forEach((col, i) => {
      const columna = i + 2;
      if (!col.dia.abierto) {
        piezas.push({
          clave: `cerrado-${col.dia.fecha}-${col.cancha.id}`,
          tipo: 'cerrado',
          columna,
          fila: FILAS_ENCABEZADO + 1,
          filas: filas.length,
          texto: 'Cerrado',
          detalle: 'Sin atención este día',
        });
        return;
      }
      for (const b of s.bloqueos) {
        if (b.fecha === col.dia.fecha && (b.canchaId === null || b.canchaId === col.cancha.id)) {
          piezas.push({
            clave: `bloqueo-${b.id}-${col.cancha.id}`,
            tipo: 'bloqueo',
            columna,
            ...ubicar(b.inicio, b.fin),
            texto: 'Bloqueado',
            detalle: `${b.inicio} – ${b.fin} · ${b.motivo}`,
          });
        }
      }
      for (const r of s.reservas) {
        if (r.fecha === col.dia.fecha && r.canchaId === col.cancha.id) {
          piezas.push({
            clave: `reserva-${r.id}`,
            tipo: 'reserva',
            columna,
            ...ubicar(r.inicio, r.fin),
            reserva: r,
            texto: ESTADO_RESERVA[r.estado].texto,
            detalle: `${r.inicio} – ${r.fin} · ${r.cliente}`,
          });
        }
      }
    });
    return piezas;
  });

  protected readonly hora = aHora;
  protected readonly diaDeSemana = diaDeSemana;
  protected readonly filasEncabezado = FILAS_ENCABEZADO;

  constructor() {
    // RNF-14: la semana se actualiza sola, sin atenuar la grilla mientras llega.
    inject(TiempoReal).cambios.pipe(takeUntilDestroyed()).subscribe(() => this.cargar(true));
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected moverSemana(semanas: number): void {
    const s = this.semana();
    this.fecha.set(sumarDias(s?.desde ?? this.fecha(), semanas * 7));
    this.cargar();
  }

  protected irAEstaSemana(): void {
    this.fecha.set(hoyEnElComplejo());
    this.cargar();
  }

  protected filtrar(canchaId: number | null): void {
    this.canchaId.set(canchaId);
  }

  protected clase(reserva: ReservaSemana): string {
    return ESTADO_RESERVA[reserva.estado].clase;
  }

  protected esHoy(fecha: string): boolean {
    return fecha === hoyEnElComplejo();
  }

  protected abrir(reserva: ReservaSemana): void {
    const cancha = this.semana()?.canchas.find((c) => c.id === reserva.canchaId)?.nombre ?? '';
    this.dialogo
      .open(DialogoReserva, { data: { reserva, cancha }, autoFocus: 'first-tabbable', maxWidth: '96vw' })
      .afterClosed()
      .subscribe((resultado: ResultadoDialogoReserva | undefined) => {
        if (resultado?.cancelada) {
          this.error.set(null);
          this.exito.set(resultado.mensaje);
          this.cambio.emit();
          this.cargar();
        }
      });
  }

  /** @param enSilencio sin indicador de carga: la recarga la pidió el tiempo real, no el usuario */
  private cargar(enSilencio = false): void {
    if (!enSilencio) {
      this.cargando.set(true);
    }
    this.api.semana(this.fecha()).subscribe({
      next: (semana) => {
        this.semana.set(semana);
        if (this.canchaId() !== null && !semana.canchas.some((c) => c.id === this.canchaId())) {
          this.canchaId.set(null);
        }
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.error.set(mensajeDe(error));
      },
    });
  }
}
