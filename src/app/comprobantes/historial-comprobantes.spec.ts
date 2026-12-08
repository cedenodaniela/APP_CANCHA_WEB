import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { estabilizar, proveedoresDePrueba } from '../../testing/panel';
import { HistorialComprobantes } from './historial-comprobantes';
import { ComprobanteHistorial } from './modelos';

const URL_HISTORIAL = `${environment.apiUrl}/comprobantes`;

const RECHAZADO: ComprobanteHistorial = {
  reservaId: 5,
  cliente: 'Ana Pérez',
  cancha: 'Cancha 2',
  fecha: '2026-12-07',
  inicio: '20:00',
  fin: '21:00',
  total: '25.00',
  estadoReserva: 'RECHAZADA',
  subidoEn: '2026-12-07T15:00:00Z',
  resultado: 'RECHAZADO',
  revisadoEn: '2026-12-07T15:10:00Z',
  revisadoPor: 'Daniela Cedeño',
  motivoRechazo: 'El monto no coincide',
};

/** RF-20 · Historial de comprobantes de la pantalla 14, paginado y filtrado en el backend. */
describe('HistorialComprobantes', () => {
  let fixture: ComponentFixture<HistorialComprobantes>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HistorialComprobantes], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(HistorialComprobantes);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => http.verify());

  it('dado el historial, cuando abre la pestaña, entonces pide la primera página y muestra quién lo revisó', async () => {
    const solicitud = http.expectOne((r) => r.url === URL_HISTORIAL);
    expect(solicitud.request.params.get('estado')).toBe('TODOS');
    expect(solicitud.request.params.get('pagina')).toBe('0');
    expect(solicitud.request.params.get('tamano')).toBe('20');
    solicitud.flush({ comprobantes: [RECHAZADO], pagina: 0, tamano: 20, total: 1 });
    await estabilizar(fixture);

    const texto = (fixture.nativeElement as HTMLElement).textContent;
    expect(texto).toContain('Rechazado');
    expect(texto).toContain('Daniela Cedeño');
    expect(texto).toContain('El monto no coincide');
  });

  it('dado un filtro, cuando elige Aprobados, entonces vuelve a la primera página con ese filtro', async () => {
    http.expectOne((r) => r.url === URL_HISTORIAL).flush({ comprobantes: [RECHAZADO], pagina: 0, tamano: 20, total: 1 });
    await estabilizar(fixture);

    // El botón real está dentro de mat-button-toggle.
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-prueba="filtro-APROBADOS"] button')?.click();
    await estabilizar(fixture);

    const solicitud = http.expectOne((r) => r.url === URL_HISTORIAL && r.params.get('estado') === 'APROBADOS');
    expect(solicitud.request.params.get('pagina')).toBe('0');
    solicitud.flush({ comprobantes: [], pagina: 0, tamano: 20, total: 0 });
    await estabilizar(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No hay comprobantes con este filtro.');
  });
});
