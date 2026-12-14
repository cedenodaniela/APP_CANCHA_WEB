import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { avisarCambioDeReserva, elemento, estabilizar, proveedoresDePrueba, responderError } from '../../testing/panel';
import { Tablero as DatosTablero } from './modelos';
import { Tablero } from './tablero';

const API = environment.apiUrl;

const DATOS: DatosTablero = {
  fecha: '2026-12-08',
  reservasDelDia: 6,
  ocupacion: { horasDisponibles: '28', horasReservadas: '9', porcentaje: '32.14' },
  comprobantesPorVerificar: 3,
  cobrado: { transferencias: '90.00', efectivo: '45.00', total: '135.00' },
};

/** RF-19 · Indicadores del tablero (pantalla 13). */
describe('Tablero', () => {
  let fixture: ComponentFixture<Tablero>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Tablero], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(Tablero);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
    // La agenda semanal se prueba aparte.
    http.match((r) => r.url === `${API}/agenda/semana`);
  });

  afterEach(() => http.verify());

  it('dados los indicadores del backend, entonces los muestra tal como llegan', async () => {
    http.expectOne(`${API}/tablero`).flush(DATOS);
    await estabilizar(fixture);

    expect(elemento('indicador-reservas')?.textContent).toContain('6');
    expect(elemento('indicador-ocupacion')?.textContent).toContain('32.14 %');
    expect(elemento('indicador-ocupacion')?.textContent).toContain('9 de 28 h');
    expect(elemento('indicador-comprobantes')?.textContent).toContain('3');
    expect(elemento('indicador-comprobantes')?.getAttribute('href')).toBe('/comprobantes');
  });

  it('dado el cobrado del día, entonces muestra el total y separa transferencias y efectivo', async () => {
    http.expectOne(`${API}/tablero`).flush(DATOS);
    await estabilizar(fixture);

    const cobrado = elemento('indicador-cobrado')?.textContent ?? '';
    expect(cobrado).toContain('$135.00');
    expect(cobrado).toContain('Transferencias $90.00');
    expect(cobrado).toContain('Efectivo $45.00');
  });

  it('dado un cambio de reserva en otro lado, entonces vuelve a pedir los indicadores sin recargar (RNF-14)', async () => {
    http.expectOne(`${API}/tablero`).flush(DATOS);
    await estabilizar(fixture);

    await avisarCambioDeReserva(fixture);
    http.match((r) => r.url === `${API}/agenda/semana`);
    http.expectOne(`${API}/tablero`).flush({ ...DATOS, reservasDelDia: 7 });
    await estabilizar(fixture);

    expect(elemento('indicador-reservas')?.textContent).toContain('7');
  });

  it('dado un error del backend, entonces muestra su mensaje', async () => {
    responderError(http.expectOne(`${API}/tablero`), 500, 'ERROR_INTERNO', 'No se pudo calcular el tablero.');
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se pudo calcular el tablero.');
  });
});
