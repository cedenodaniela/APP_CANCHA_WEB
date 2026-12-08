import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../environments/environment';
import { elemento, estabilizar, proveedoresDePrueba, pulsar, responderError, textoDelDocumento } from '../../testing/panel';
import { DialogoReserva } from './dialogo-reserva';
import { ReservaSemana } from './modelos';

const API = environment.apiUrl;

function reserva(cambios: Partial<ReservaSemana> = {}): ReservaSemana {
  return {
    id: 7,
    canchaId: 1,
    fecha: '2026-12-08',
    inicio: '18:00',
    fin: '19:00',
    estado: 'CONFIRMADA',
    metodoPago: 'EFECTIVO',
    total: '25.00',
    montoAPagar: '25.00',
    cliente: 'Ana Pérez',
    telefono: '0991234567',
    cancelable: true,
    tieneComprobante: false,
    ...cambios,
  };
}

/** RF-19 · Detalle de una reserva desde la agenda semanal, con las acciones que permite su estado. */
describe('DialogoReserva', () => {
  let fixture: ComponentFixture<DialogoReserva>;
  let http: HttpTestingController;
  let cerrar: ReturnType<typeof vi.fn>;

  async function abrir(r: ReservaSemana) {
    cerrar = vi.fn();
    await TestBed.configureTestingModule({
      imports: [DialogoReserva],
      providers: [
        ...proveedoresDePrueba(),
        { provide: MAT_DIALOG_DATA, useValue: { reserva: r, cancha: 'Cancha 1' } },
        { provide: MatDialogRef, useValue: { close: cerrar } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DialogoReserva);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  }

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  function texto(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('dada una reserva en efectivo confirmada, entonces muestra sus datos y avisa que el cobro se registra desde la app', async () => {
    await abrir(reserva());

    expect(texto()).toContain('Reserva de Cancha 1');
    expect(texto()).toContain('Confirmada');
    expect(texto()).toContain('18:00 – 19:00');
    expect(texto()).toContain('0991234567');
    expect(texto()).toContain('Efectivo');
    expect(texto()).toContain('$25.00');
    expect(texto()).toContain('desde la app');
    expect(elemento('ver-comprobante')).toBeNull();
  });

  it('dada una reserva cancelable, cuando confirma la cancelación, entonces la cancela y cierra con el saldo acreditado', async () => {
    await abrir(reserva({ metodoPago: 'TRANSFERENCIA', estado: 'PAGADA' }));

    await pulsar(fixture, 'cancelar-reserva');
    expect(textoDelDocumento()).toContain('no se devuelve dinero');
    await pulsar(fixture, 'aceptar-confirmacion');
    http.expectOne(`${API}/agenda/reservas/7/cancelar`).flush({ reservaId: 7, estado: 'CANCELADA', saldoAcreditado: '25.00' });

    expect(cerrar).toHaveBeenCalledWith({
      cancelada: true,
      mensaje: expect.stringContaining('Se acreditaron $25.00 a su saldo a favor.'),
    });
  });

  it('dada una reserva en efectivo sin pagar, cuando la cancela, entonces el mensaje no habla de saldo', async () => {
    await abrir(reserva());

    await pulsar(fixture, 'cancelar-reserva');
    await pulsar(fixture, 'aceptar-confirmacion');
    http.expectOne(`${API}/agenda/reservas/7/cancelar`).flush({ reservaId: 7, estado: 'CANCELADA', saldoAcreditado: '0.00' });

    expect(cerrar).toHaveBeenCalledWith({ cancelada: true, mensaje: expect.not.stringContaining('saldo') });
  });

  it('dada la confirmación, cuando se arrepiente, entonces no cancela nada', async () => {
    await abrir(reserva());

    await pulsar(fixture, 'cancelar-reserva');
    await pulsar(fixture, 'cancelar-confirmacion');

    http.expectNone(`${API}/agenda/reservas/7/cancelar`);
    expect(cerrar).not.toHaveBeenCalled();
  });

  it('dado que el backend rechaza la cancelación por plazo, entonces muestra su mensaje y no cierra', async () => {
    await abrir(reserva());

    await pulsar(fixture, 'cancelar-reserva');
    await pulsar(fixture, 'aceptar-confirmacion');
    responderError(http.expectOne(`${API}/agenda/reservas/7/cancelar`), 409, 'FUERA_DE_PLAZO', 'Ya pasó el plazo de cancelación.');
    await estabilizar(fixture);

    expect(texto()).toContain('Ya pasó el plazo de cancelación.');
    expect(cerrar).not.toHaveBeenCalled();
  });

  it('dada una reserva en verificación, entonces no ofrece cancelar y lleva a verificar el comprobante', async () => {
    await abrir(reserva({ estado: 'EN_VERIFICACION', metodoPago: 'TRANSFERENCIA', cancelable: false, tieneComprobante: true }));

    expect(elemento('cancelar-reserva')).toBeNull();
    expect(elemento('ir-a-verificar')).not.toBeNull();
    expect(texto()).toContain('no se puede cancelar');
  });

  it('dada una reserva con comprobante, cuando pulsa «Ver comprobante», entonces descarga la imagen con sesión', async () => {
    await abrir(reserva({ estado: 'PAGADA', metodoPago: 'TRANSFERENCIA', tieneComprobante: true }));

    await pulsar(fixture, 'ver-comprobante');
    http.expectOne(`${API}/reservas/7/comprobante`).flush(new Blob(['x'], { type: 'image/webp' }));
    await estabilizar(fixture);

    expect(elemento('ver-comprobante')?.textContent).toContain('Ocultar comprobante');
  });

  it('dada una reserva fuera de plazo, entonces no ofrece cancelar y lo explica', async () => {
    await abrir(reserva({ cancelable: false }));

    expect(elemento('cancelar-reserva')).toBeNull();
    expect(texto()).toContain('Ya pasó el plazo');
  });
});
