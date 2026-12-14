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
    cobrable: true,
    inasistenciaMarcable: true,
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

  it('dada una reserva en efectivo confirmada, entonces muestra sus datos y ofrece registrar el pago o la inasistencia', async () => {
    await abrir(reserva());

    expect(texto()).toContain('Reserva de Cancha 1');
    expect(texto()).toContain('Confirmada');
    expect(texto()).toContain('18:00 – 19:00');
    expect(texto()).toContain('0991234567');
    expect(texto()).toContain('Efectivo');
    expect(texto()).toContain('$25.00');
    expect(texto()).not.toContain('desde la app');
    expect(elemento('registrar-pago')).not.toBeNull();
    expect(elemento('marcar-inasistencia')).not.toBeNull();
    expect(elemento('ver-comprobante')).toBeNull();
  });

  it('dada una reserva cancelable, cuando confirma la cancelación, entonces la cancela y cierra con el saldo acreditado', async () => {
    await abrir(reserva({ metodoPago: 'TRANSFERENCIA', estado: 'PAGADA', cobrable: false, inasistenciaMarcable: false }));

    await pulsar(fixture, 'cancelar-reserva');
    expect(textoDelDocumento()).toContain('no se devuelve dinero');
    await pulsar(fixture, 'aceptar-confirmacion');
    http.expectOne(`${API}/agenda/reservas/7/cancelar`).flush({ reservaId: 7, estado: 'CANCELADA', saldoAcreditado: '25.00' });

    expect(cerrar).toHaveBeenCalledWith({
      cambiada: true,
      mensaje: expect.stringContaining('Se acreditaron $25.00 a su saldo a favor.'),
    });
  });

  it('dada una reserva en efectivo sin pagar, cuando la cancela, entonces el mensaje no habla de saldo', async () => {
    await abrir(reserva());

    await pulsar(fixture, 'cancelar-reserva');
    await pulsar(fixture, 'aceptar-confirmacion');
    http.expectOne(`${API}/agenda/reservas/7/cancelar`).flush({ reservaId: 7, estado: 'CANCELADA', saldoAcreditado: '0.00' });

    expect(cerrar).toHaveBeenCalledWith({ cambiada: true, mensaje: expect.not.stringContaining('saldo') });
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
    await abrir(
      reserva({ estado: 'EN_VERIFICACION', metodoPago: 'TRANSFERENCIA', cancelable: false, tieneComprobante: true, cobrable: false, inasistenciaMarcable: false }),
    );

    expect(elemento('cancelar-reserva')).toBeNull();
    expect(elemento('ir-a-verificar')).not.toBeNull();
    expect(texto()).toContain('no se puede cancelar');
  });

  it('dada una reserva con comprobante, cuando pulsa «Ver comprobante», entonces descarga la imagen con sesión', async () => {
    await abrir(reserva({ estado: 'PAGADA', metodoPago: 'TRANSFERENCIA', tieneComprobante: true, cobrable: false, inasistenciaMarcable: false }));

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

  describe('pago en efectivo desde el panel (RF-10, DERCAS 0.7)', () => {
    it('dada una reserva en efectivo confirmada, cuando confirma el pago, entonces la registra y cierra para recargar la agenda', async () => {
      await abrir(reserva({ montoAPagar: '15.00' }));

      await pulsar(fixture, 'registrar-pago');
      expect(textoDelDocumento()).toContain('recibiste $15.00 en efectivo de Ana Pérez');
      await pulsar(fixture, 'aceptar-confirmacion');
      const solicitud = http.expectOne(`${API}/reservas/7/pago-efectivo`);
      expect(solicitud.request.method).toBe('POST');
      solicitud.flush({ reservaId: 7, estado: 'PAGADA' });

      expect(cerrar).toHaveBeenCalledWith({ cambiada: true, mensaje: expect.stringContaining('Se registró el pago en efectivo de Ana Pérez') });
    });

    it('dada una reserva en efectivo confirmada, cuando confirma «No asistió», entonces la marca y avisa la consecuencia antes', async () => {
      await abrir(reserva());

      await pulsar(fixture, 'marcar-inasistencia');
      expect(textoDelDocumento()).toContain('limitado a pagar por transferencia');
      await pulsar(fixture, 'aceptar-confirmacion');
      http.expectOne(`${API}/reservas/7/inasistencia`).flush({ reservaId: 7, estado: 'NO_ASISTIO' });

      expect(cerrar).toHaveBeenCalledWith({ cambiada: true, mensaje: expect.stringContaining('Se registró la inasistencia de Ana Pérez') });
    });

    it('dada la confirmación de «No asistió», cuando se arrepiente, entonces no marca nada', async () => {
      await abrir(reserva());

      await pulsar(fixture, 'marcar-inasistencia');
      await pulsar(fixture, 'cancelar-confirmacion');

      http.expectNone(`${API}/reservas/7/inasistencia`);
      expect(cerrar).not.toHaveBeenCalled();
    });

    it('dado que otro administrador ya la cobró desde la app, entonces muestra el mensaje del backend y no cierra', async () => {
      await abrir(reserva());

      await pulsar(fixture, 'registrar-pago');
      await pulsar(fixture, 'aceptar-confirmacion');
      responderError(
        http.expectOne(`${API}/reservas/7/pago-efectivo`),
        409,
        'TRANSICION_INVALIDA',
        'No se puede registrar el pago en efectivo de una reserva PAGADA.',
      );
      await estabilizar(fixture);

      expect(texto()).toContain('No se puede registrar el pago en efectivo');
      expect(cerrar).not.toHaveBeenCalled();
      expect((elemento('registrar-pago') as HTMLButtonElement).disabled).toBe(false);
    });

    it('dada una reserva por transferencia o ya pagada, entonces no ofrece cobrar en efectivo', async () => {
      await abrir(reserva({ metodoPago: 'EFECTIVO', estado: 'PAGADA', cobrable: false, inasistenciaMarcable: false }));

      expect(elemento('registrar-pago')).toBeNull();
      expect(elemento('marcar-inasistencia')).toBeNull();
    });

    it('dada una reserva en efectivo que todavía no empieza, entonces ofrece el pago pero no «No asistió» y dice desde cuándo (DERCAS 0.8)', async () => {
      await abrir(reserva({ inasistenciaMarcable: false }));

      expect(elemento('registrar-pago')).not.toBeNull();
      expect(elemento('marcar-inasistencia')).toBeNull();
      expect(elemento('nota-cobro')?.textContent).toContain('desde las 18:00');
    });

    it('dada una reserva por cerrar, entonces la muestra en naranja con su texto y ofrece cerrarla', async () => {
      await abrir(reserva({ estado: 'POR_CERRAR', cancelable: false }));

      expect(elemento('estado-reserva')?.textContent).toContain('Por cerrar');
      expect(elemento('estado-reserva')?.className).toContain('reserva--pendiente');
      expect(elemento('nota-cobro')?.textContent).toContain('El horario terminó sin registrar el pago');
      expect(elemento('registrar-pago')).not.toBeNull();
      expect(elemento('marcar-inasistencia')).not.toBeNull();
      expect(texto()).not.toContain('Ya pasó el plazo');
    });
  });
});
