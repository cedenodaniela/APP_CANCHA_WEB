import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { environment } from '../../environments/environment';
import { hoyEnElComplejo } from '../core/zona-horaria';
import {
  avisarCambioDeReserva,
  elemento,
  estabilizar,
  proveedoresDePrueba,
  pulsar,
  responderError,
  textoDelDocumento,
} from '../../testing/panel';
import { AgendaSemanal } from './agenda-semanal';
import { AgendaSemanal as Semana, ReservaSemana } from './modelos';

const API = environment.apiUrl;

function reserva(id: number, cambios: Partial<ReservaSemana> = {}): ReservaSemana {
  return {
    id,
    canchaId: 1,
    fecha: '2026-12-08',
    inicio: '18:00',
    fin: '20:00',
    estado: 'PAGADA',
    metodoPago: 'TRANSFERENCIA',
    total: '50.00',
    montoAPagar: '50.00',
    cliente: 'Ana Pérez',
    telefono: '0991234567',
    cancelable: true,
    tieneComprobante: true,
    cobrable: false,
    inasistenciaMarcable: false,
    ...cambios,
  };
}

function semana(cambios: Partial<Semana> = {}): Semana {
  const dias = ['07', '08', '09', '10', '11', '12', '13'].map((d) => ({
    fecha: `2026-12-${d}`,
    abierto: d !== '13',
    apertura: d !== '13' ? '10:00' : null,
    cierre: d !== '13' ? '24:00' : null,
  }));
  return {
    desde: '2026-12-07',
    hasta: '2026-12-13',
    minutosBloque: 60,
    dias,
    canchas: [
      { id: 1, nombre: 'Cancha 1', activa: true },
      { id: 2, nombre: 'Cancha 2', activa: true },
    ],
    reservas: [reserva(10), reserva(11, { canchaId: 2, fecha: '2026-12-09', inicio: '10:00', fin: '11:00', estado: 'EN_VERIFICACION', cliente: 'Luis Mora', cancelable: false })],
    bloqueos: [{ id: 5, canchaId: null, fecha: '2026-12-10', inicio: '12:00', fin: '14:00', motivo: 'Mantenimiento' }],
    ...cambios,
  };
}

/** RF-19 · Agenda semanal de la pantalla 13. */
describe('AgendaSemanal', () => {
  let fixture: ComponentFixture<AgendaSemanal>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AgendaSemanal], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(AgendaSemanal);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  function pedidoDeSemana() {
    return http.expectOne((r) => r.url === `${API}/agenda/semana`);
  }

  async function conSemana(datos: Semana = semana()) {
    pedidoDeSemana().flush(datos);
    await estabilizar(fixture);
  }

  function texto(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('dado que abre el tablero, cuando carga la agenda, entonces pide la semana de hoy en el complejo', async () => {
    const pedido = pedidoDeSemana();
    expect(pedido.request.params.get('fecha')).toBe(hoyEnElComplejo());
    pedido.flush(semana());
    await estabilizar(fixture);

    expect(elemento('rango-semana')?.textContent).toContain('7 dic');
  });

  it('dada una semana con reservas, bloqueos y un día cerrado, entonces muestra cada uno con su texto', async () => {
    await conSemana();

    expect(texto()).toContain('Pagada');
    expect(texto()).toContain('En verificación');
    expect(texto()).toContain('Ana Pérez');
    expect(texto()).toContain('Bloqueado');
    expect(texto()).toContain('Cerrado');
    expect(texto()).toContain('10:00');
    expect(texto()).toContain('23:00');
  });

  it('dada una reserva de 18:00 a 20:00 con bloques de 1 hora, entonces ocupa dos filas desde la de las 18:00', async () => {
    await conSemana();

    const pieza = elemento('reserva-10')!;
    // Filas: 2 de encabezado y una por hora desde las 10:00 → las 18:00 son la fila 11.
    expect(pieza.style.gridRow).toBe('11 / span 2');
    // Columnas: horas, luego lunes (C1, C2) y martes (C1) → martes cancha 1 es la columna 4.
    expect(pieza.style.gridColumn).toContain('4');
    expect(pieza.className).toContain('reserva--confirmada');
  });

  it('dada la semana actual, cuando pasa a la siguiente, entonces pide la semana que empieza siete días después', async () => {
    await conSemana();

    await pulsar(fixture, 'semana-siguiente');
    const pedido = pedidoDeSemana();
    expect(pedido.request.params.get('fecha')).toBe('2026-12-14');
    pedido.flush(semana({ desde: '2026-12-14', hasta: '2026-12-20', reservas: [], bloqueos: [] }));
    await estabilizar(fixture);

    expect(elemento('rango-semana')?.textContent).toContain('14 dic');
    await pulsar(fixture, 'semana-anterior');
    expect(pedidoDeSemana().request.params.get('fecha')).toBe('2026-12-07');
  });

  it('dado el filtro de cancha, cuando elige la cancha 2, entonces solo muestra sus reservas', async () => {
    await conSemana();

    (fixture.componentInstance as unknown as { filtrar(id: number | null): void }).filtrar(2);
    await estabilizar(fixture);

    expect(elemento('reserva-10')).toBeNull();
    expect(elemento('reserva-11')).not.toBeNull();
    expect(texto()).not.toContain('Ana Pérez');
  });

  it('dado un cambio de reserva en otro lado, entonces vuelve a pedir la misma semana sin atenuar la grilla (RNF-14)', async () => {
    await conSemana();

    await avisarCambioDeReserva(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.tarjeta--cargando')).toBeNull();
    const pedido = pedidoDeSemana();
    expect(pedido.request.params.get('fecha')).toBeTruthy();
    pedido.flush(semana({ reservas: [] }));
    await estabilizar(fixture);
    expect(texto()).not.toContain('Luis Mora');
  });

  it('dado un error al cargar, entonces muestra el mensaje del backend', async () => {
    responderError(pedidoDeSemana(), 500, 'ERROR_INTERNO', 'No se pudo cargar la agenda.');
    await estabilizar(fixture);

    expect(texto()).toContain('No se pudo cargar la agenda.');
  });

  it('dada una reserva, cuando la pulsa, entonces abre su detalle', async () => {
    await conSemana();

    await pulsar(fixture, 'reserva-10');
    http.expectNone(`${API}/reservas/10/comprobante`);

    expect(textoDelDocumento()).toContain('Reserva de Cancha 1');
    expect(elemento('estado-reserva')?.textContent).toContain('Pagada');
  });

  it('dado el detalle abierto, cuando cancela la reserva, entonces avisa, emite el cambio y recarga la semana', async () => {
    await conSemana();
    let cambios = 0;
    fixture.componentInstance.cambio.subscribe(() => cambios++);

    await pulsar(fixture, 'reserva-10');
    await pulsar(fixture, 'cancelar-reserva');
    await pulsar(fixture, 'aceptar-confirmacion');
    http.expectOne(`${API}/agenda/reservas/10/cancelar`).flush({ reservaId: 10, estado: 'CANCELADA', saldoAcreditado: '50.00' });
    await estabilizar(fixture);

    expect(cambios).toBe(1);
    expect(texto()).toContain('Se canceló la reserva de Ana Pérez');
    expect(texto()).toContain('Se acreditaron $50.00');
    await conSemana(semana({ reservas: [] }));
    expect(elemento('reserva-10')).toBeNull();
  });
});
