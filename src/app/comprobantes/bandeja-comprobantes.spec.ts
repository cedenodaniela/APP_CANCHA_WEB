import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { environment } from '../../environments/environment';
import {
  elemento,
  escribir,
  estabilizar,
  proveedoresDePrueba,
  pulsar,
  responderError,
  avisarCambioDeReserva,
  textoDelDocumento,
} from '../../testing/panel';
import { BandejaComprobantes } from './bandeja-comprobantes';
import { ComprobantePendiente } from './modelos';

const API = environment.apiUrl;
const URL_PENDIENTES = `${API}/comprobantes/pendientes`;

function pendiente(reservaId: number, cambios: Partial<ComprobantePendiente> = {}): ComprobantePendiente {
  return {
    reservaId,
    cliente: `Cliente ${reservaId}`,
    canchaId: 1,
    cancha: 'Cancha 1',
    fecha: '2026-12-10',
    inicio: '18:00',
    fin: '19:00',
    total: '25.00',
    subidoEn: '2026-12-08T15:00:00Z',
    cancelacionSolicitada: false,
    ...cambios,
  };
}

/** RF-20 · Bandeja «Por revisar» de la pantalla 14 (CU-22). */
describe('BandejaComprobantes', () => {
  let fixture: ComponentFixture<BandejaComprobantes>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BandejaComprobantes], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(BandejaComprobantes);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  /** Responde la lista y la imagen del primero, que se elige solo. */
  async function conPendientes(lista: ComprobantePendiente[], imagenCarga = true) {
    http.expectOne(URL_PENDIENTES).flush(lista);
    await estabilizar(fixture);
    if (lista.length > 0) {
      const imagen = http.expectOne(`${API}/reservas/${lista[0].reservaId}/comprobante`);
      if (imagenCarga) {
        imagen.flush(new Blob(['png'], { type: 'image/png' }));
      } else {
        imagen.flush(null, { status: 500, statusText: 'Error' });
      }
      await estabilizar(fixture);
    }
  }

  it('dados los pendientes, cuando abre la bandeja, entonces los muestra en el orden del backend con el monto esperado', async () => {
    await conPendientes([
      pendiente(2, { cancelacionSolicitada: true }),
      pendiente(1, { total: '45.00', montoEsperado: '30.00' }),
    ]);

    const items = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.item strong')].map((e) => e.textContent);
    expect(items).toEqual(['Cliente 2', 'Cliente 1']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Pidió cancelar');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('$ 30.00');
  });

  it('dado un comprobante nuevo subido desde la app, entonces aparece sin recargar y se mantiene el elegido (RNF-14)', async () => {
    await conPendientes([pendiente(1)]);

    await avisarCambioDeReserva(fixture);
    http.expectOne(URL_PENDIENTES).flush([pendiente(1), pendiente(3)]);
    await estabilizar(fixture);

    const items = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.item strong')].map((e) => e.textContent);
    expect(items).toEqual(['Cliente 1', 'Cliente 3']);
  });

  it('dado un comprobante cargado, cuando lo aprueba, entonces lo quita y pasa al siguiente', async () => {
    await conPendientes([pendiente(1), pendiente(2)]);

    await pulsar(fixture, 'aprobar');
    http.expectOne(`${API}/reservas/1/aprobar`).flush({ reservaId: 1, estado: 'PAGADA' });
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Se aprobó el pago de Cliente 1.');
    expect(elemento('pendiente-1')).toBeNull();
    http.expectOne(`${API}/reservas/2/comprobante`).flush(new Blob(['png']));
  });

  it('dado que otro administrador ya lo verificó, cuando lo aprueba, entonces avisa y recarga la lista', async () => {
    await conPendientes([pendiente(1)]);

    await pulsar(fixture, 'aprobar');
    responderError(http.expectOne(`${API}/reservas/1/aprobar`), 409, 'TRANSICION_INVALIDA', 'Este comprobante ya fue verificado.');
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Este comprobante ya fue verificado.');
    http.expectOne(URL_PENDIENTES).flush([]);
    await estabilizar(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No hay comprobantes por revisar.');
  });

  it('dada una imagen que no carga, cuando la ve, entonces no deja aprobar ni rechazar y ofrece reintentar', async () => {
    await conPendientes([pendiente(1)], false);

    expect(elemento<HTMLButtonElement>('aprobar')?.disabled).toBe(true);
    expect(elemento<HTMLButtonElement>('rechazar')?.disabled).toBe(true);
    await pulsar(fixture, 'reintentar-imagen');
    http.expectOne(`${API}/reservas/1/comprobante`).flush(new Blob(['png']));
    await estabilizar(fixture);

    expect(elemento<HTMLButtonElement>('aprobar')?.disabled).toBe(false);
  });

  it('dado un rechazo sin motivo, cuando lo envía, entonces muestra el mensaje del backend y no lo quita', async () => {
    await conPendientes([pendiente(1)]);

    await pulsar(fixture, 'rechazar');
    await pulsar(fixture, 'confirmar-rechazo');
    const sinMotivo = http.expectOne(`${API}/reservas/1/rechazar`);
    expect(sinMotivo.request.body).toEqual({ motivo: '' });
    responderError(sinMotivo, 400, 'RESERVA_INVALIDA', 'Escribe el motivo del rechazo.');
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('Escribe el motivo del rechazo.');
    await escribir(fixture, 'motivo-rechazo', '  El monto no coincide ');
    await pulsar(fixture, 'confirmar-rechazo');
    const conMotivo = http.expectOne(`${API}/reservas/1/rechazar`);
    expect(conMotivo.request.body).toEqual({ motivo: 'El monto no coincide' });
    conMotivo.flush({ reservaId: 1, estado: 'RECHAZADA' });
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Se rechazó el comprobante de Cliente 1.');
  });
});
