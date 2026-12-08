import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { elemento, estabilizar, proveedoresDePrueba, pulsar, responderError } from '../../testing/panel';
import { Reporte } from './modelos';
import { ReportesPagina } from './reportes-pagina';

const API = environment.apiUrl;

function reporte(cambios: Partial<Reporte> = {}): Reporte {
  const o = (d: string, r: string, p: string) => ({ horasDisponibles: d, horasReservadas: r, porcentaje: p });
  return {
    desde: '2026-12-07',
    hasta: '2026-12-08',
    ocupacion: o('56.0', '10.0', '17.9'),
    porCancha: [
      { id: 1, nombre: 'Cancha 1', ocupacion: o('28.0', '7.0', '25.0'), porFranja: [{ inicio: '18:00', fin: '24:00', ocupacion: o('12.0', '6.0', '50.0') }] },
      { id: 2, nombre: 'Cancha 2', ocupacion: o('28.0', '3.0', '10.7'), porFranja: [{ inicio: '18:00', fin: '24:00', ocupacion: o('12.0', '1.0', '8.3') }] },
    ],
    porFranja: [{ inicio: '18:00', fin: '24:00', ocupacion: o('24.0', '7.0', '29.2') }],
    ingresos: { transferencias: '90.00', efectivo: '45.00', cobrado: '135.00', saldoAplicado: '20.00' },
    reservas: { pagadas: 5, canceladas: 2, saldoPorCancelaciones: '40.00', expiradas: 1, rechazadas: 0, inasistencias: 3 },
    porDia: [
      { fecha: '2026-12-07', horasReservadas: '6.0', cobrado: '90.00' },
      { fecha: '2026-12-08', horasReservadas: '4.0', cobrado: '45.00' },
    ],
    inasistentes: [
      { clienteId: 8, nombre: 'Luis Vera', telefono: null, inasistencias: 1 },
      { clienteId: 7, nombre: 'Ana Mera', telefono: '0991234567', inasistencias: 2 },
    ],
    ...cambios,
  };
}

/** RF-23 · Pantalla 17: reportes de RF-17 con exportación a CSV. */
describe('ReportesPagina', () => {
  let fixture: ComponentFixture<ReportesPagina>;
  let http: HttpTestingController;

  beforeEach(async () => {
    // Martes 8 de diciembre de 2026 al mediodía en Guayaquil; solo se simula la fecha.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-08T17:00:00Z'));
    await TestBed.configureTestingModule({ imports: [ReportesPagina], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(ReportesPagina);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function pedido(desde: string, hasta: string) {
    return http.expectOne(`${API}/reportes?desde=${desde}&hasta=${hasta}`);
  }

  async function conReporte(datos: Reporte = reporte()) {
    pedido('2026-12-07', '2026-12-08').flush(datos);
    await estabilizar(fixture);
  }

  /** Texto con un espacio entre celdas y entre términos y valores de las listas. */
  function texto(nombre?: string): string {
    const raiz = nombre ? elemento(nombre) : (fixture.nativeElement as HTMLElement);
    const partes = [...(raiz?.querySelectorAll('dt, dd, td') ?? [])];
    const contenido = partes.length ? partes.map((p) => p.textContent).join(' ') : (raiz?.textContent ?? '');
    return contenido.replace(/\s+/g, ' ');
  }

  it('dado que abre reportes, entonces pide la semana actual de lunes a hoy y muestra el resumen', async () => {
    await conReporte();

    expect(texto('titulo-periodo')).toContain('7 dic – 8 dic 2026');
    expect(texto('resumen-ocupacion')).toContain('17.9 %');
    expect(texto('resumen-ocupacion')).toContain('10.0 de 56.0 h');
    expect(texto('resumen-cobrado')).toContain('$135.00');
    expect(texto('resumen-saldo')).toContain('$20.00');
    expect(elemento<HTMLButtonElement>('periodo-siguiente')?.disabled).toBe(true);
  });

  it('dado el reporte, entonces muestra la ocupación total, por franja, por cancha y por cancha y franja', async () => {
    await conReporte();

    const filas = [...elemento('tabla-ocupacion')!.querySelectorAll('tr.mat-mdc-row')].map((f) =>
      [...f.querySelectorAll('td')].map((c) => c.textContent!.trim()).filter(Boolean).join(' '),
    );
    expect(filas).toEqual([
      'Todas las canchas Todo el día 56.0 h 10.0 h 17.9 %',
      '18:00 a 24:00 24.0 h 7.0 h 29.2 %',
      'Cancha 1 Todo el día 28.0 h 7.0 h 25.0 %',
      '18:00 a 24:00 12.0 h 6.0 h 50.0 %',
      'Cancha 2 Todo el día 28.0 h 3.0 h 10.7 %',
      '18:00 a 24:00 12.0 h 1.0 h 8.3 %',
    ]);
  });

  it('dado el reporte, entonces separa ingresos por método y el saldo aplicado, y cuenta cancelaciones, expiradas e inasistencias', async () => {
    await conReporte();

    expect(texto('ingresos')).toContain('Transferencias $90.00');
    expect(texto('ingresos')).toContain('Efectivo $45.00');
    expect(texto('ingresos')).toContain('Saldo a favor aplicado $20.00');
    expect(texto('conteos')).toContain('Canceladas 2 · $40.00 a saldo a favor');
    expect(texto('conteos')).toContain('Expiradas 1');
    expect(texto('conteos')).toContain('Inasistencias 3');
    expect(texto('tabla-dias')).toContain('lun, 7 dic 2026');
  });

  it('dados clientes con inasistencias, entonces los ordena de más a menos y se puede ordenar por nombre', async () => {
    await conReporte();

    const nombres = () => [...elemento('tabla-inasistentes')!.querySelectorAll('tr.mat-mdc-row td:first-child')].map((c) => c.textContent!.trim());
    expect(nombres()).toEqual(['Ana Mera', 'Luis Vera']);
    expect(texto('tabla-inasistentes')).toContain('No registrado');

    (fixture.componentInstance as unknown as { ordenar(o: { active: string; direction: string }): void }).ordenar({ active: 'nombre', direction: 'desc' });
    await estabilizar(fixture);
    expect(nombres()).toEqual(['Luis Vera', 'Ana Mera']);
  });

  it('dado un periodo sin inasistencias, entonces lo dice', async () => {
    await conReporte(reporte({ inasistentes: [] }));

    expect(elemento('sin-inasistentes')).not.toBeNull();
  });

  it('dada la semana actual, cuando retrocede, entonces pide la semana anterior completa', async () => {
    await conReporte();

    await pulsar(fixture, 'periodo-anterior');
    pedido('2026-11-30', '2026-12-06').flush(reporte({ desde: '2026-11-30', hasta: '2026-12-06' }));
    await estabilizar(fixture);

    expect(texto('titulo-periodo')).toContain('30 nov – 6 dic 2026');
    expect(elemento<HTMLButtonElement>('periodo-siguiente')?.disabled).toBe(false);
  });

  it('dado el filtro, cuando elige «Mes», entonces pide del 1 a hoy y al retroceder el mes anterior completo', async () => {
    await conReporte();

    elemento('por-mes')!.querySelector('button')!.click();
    await estabilizar(fixture);
    pedido('2026-12-01', '2026-12-08').flush(reporte({ desde: '2026-12-01' }));
    await estabilizar(fixture);
    expect(texto('titulo-periodo')).toContain('diciembre de 2026');

    await pulsar(fixture, 'periodo-anterior');
    pedido('2026-11-01', '2026-11-30').flush(reporte({ desde: '2026-11-01', hasta: '2026-11-30' }));
    await estabilizar(fixture);
    expect(texto('titulo-periodo')).toContain('noviembre de 2026');
  });

  it('dado un error del backend, entonces muestra su mensaje', async () => {
    responderError(pedido('2026-12-07', '2026-12-08'), 400, 'DATOS_INVALIDOS', 'Elige un rango de hasta 92 días.');
    await estabilizar(fixture);

    expect(texto()).toContain('Elige un rango de hasta 92 días.');
    expect(elemento<HTMLButtonElement>('exportar-csv')?.disabled).toBe(true);
  });

  it('dado el reporte en pantalla, cuando exporta, entonces descarga el CSV del mismo periodo con el nombre del backend', async () => {
    await conReporte();
    const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:csv');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    let descargado = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      descargado = this.download;
    });

    await pulsar(fixture, 'exportar-csv');
    const csv = http.expectOne(`${API}/reportes/csv?desde=2026-12-07&hasta=2026-12-08`);
    expect(csv.request.responseType).toBe('blob');
    csv.flush(new Blob(['﻿Reporte de CanchApp'], { type: 'text/csv' }), {
      headers: { 'Content-Disposition': 'attachment; filename="reporte-canchapp-2026-12-07-a-2026-12-08.csv"' },
    });
    await estabilizar(fixture);

    expect(crear).toHaveBeenCalled();
    expect(descargado).toBe('reporte-canchapp-2026-12-07-a-2026-12-08.csv');
  });

  it('dado que la exportación falla, entonces muestra el mensaje y se puede volver a intentar', async () => {
    await conReporte();

    await pulsar(fixture, 'exportar-csv');
    const csv = http.expectOne(`${API}/reportes/csv?desde=2026-12-07&hasta=2026-12-08`);
    csv.flush(new Blob([JSON.stringify({ codigo: 'SIN_PERMISO', mensaje: 'No tienes permiso.' })], { type: 'application/json' }), {
      status: 403,
      statusText: 'Forbidden',
    });
    await estabilizar(fixture);
    // El cuerpo del error llega como Blob y se lee de forma asíncrona.
    await vi.waitFor(() => expect((fixture.nativeElement as HTMLElement).textContent).toContain('No tienes permiso.'));
    await estabilizar(fixture);

    expect(elemento<HTMLButtonElement>('exportar-csv')?.disabled).toBe(false);
  });
});
