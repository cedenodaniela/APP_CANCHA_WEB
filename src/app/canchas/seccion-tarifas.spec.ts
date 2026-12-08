import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { environment } from '../../environments/environment';
import {
  escribir,
  estabilizar,
  proveedoresDePrueba,
  pulsar,
  responderError,
  textoDelDocumento,
} from '../../testing/panel';
import { Tarifa } from './modelos';
import { describirDias, SeccionTarifas } from './seccion-tarifas';

const URL_TARIFAS = `${environment.apiUrl}/tarifas`;

const DIURNA: Tarifa = {
  id: 7,
  dias: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'],
  inicio: '10:00',
  fin: '18:00',
  precioHora: '20.00',
};

/** RF-21 · Pestaña «Tarifas» de la pantalla 15, con las reglas de RF-05. */
describe('SeccionTarifas', () => {
  let fixture: ComponentFixture<SeccionTarifas>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SeccionTarifas], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(SeccionTarifas);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
    http.expectOne(URL_TARIFAS).flush([DIURNA]);
    await estabilizar(fixture);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  it('dadas las tarifas, cuando abre la pestaña, entonces muestra días, franja y precio tal como llegan', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent;
    expect(texto).toContain('Todos los días');
    expect(texto).toContain('10:00 – 18:00');
    expect(texto).toContain('$ 20.00');
  });

  it('dada una tarifa que se cruza con otra, cuando la crea, entonces muestra el mensaje del backend', async () => {
    await pulsar(fixture, 'nueva-tarifa');
    await escribir(fixture, 'precio', '22,50');
    await pulsar(fixture, 'guardar-tarifa');

    const solicitud = http.expectOne((r) => r.url === URL_TARIFAS && r.method === 'POST');
    expect(solicitud.request.body).toEqual({ ...DIURNA, id: undefined, precioHora: '22.50' });
    responderError(solicitud, 409, 'TARIFA_SUPERPUESTA', 'La tarifa se cruza con otra de 10:00 a 18:00.');
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('La tarifa se cruza con otra de 10:00 a 18:00.');
  });

  it('dada la confirmación de eliminar, cuando la acepta, entonces elimina la tarifa', async () => {
    await pulsar(fixture, 'eliminar-tarifa-7');
    await pulsar(fixture, 'aceptar-confirmacion');

    http.expectOne((r) => r.url === `${URL_TARIFAS}/7` && r.method === 'DELETE').flush(null);
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Se eliminó la tarifa.');
  });

  it('dada la confirmación de eliminar, cuando la cancela, entonces no elimina nada', async () => {
    await pulsar(fixture, 'eliminar-tarifa-7');
    await pulsar(fixture, 'cancelar-confirmacion');

    http.expectNone(`${URL_TARIFAS}/7`);
  });

  it('dados varios días, cuando se describen, entonces se leen como en la app', () => {
    expect(describirDias(['VIERNES', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'])).toBe('Lunes a viernes');
    expect(describirDias(['SABADO', 'DOMINGO'])).toBe('Sábado, domingo');
  });
});
