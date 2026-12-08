import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { escribir, estabilizar, proveedoresDePrueba, pulsar, responderError } from '../../testing/panel';
import { Configuracion } from './modelos';
import { SeccionComplejo } from './seccion-complejo';

const URL_CONFIGURACION = `${environment.apiUrl}/configuracion`;

function configuracion(cambios: Partial<Configuracion['politica']> = {}): Configuracion {
  return {
    complejo: { nombre: 'Complejo Deportivo Calceta', direccion: 'Calceta, Manabí', telefono: '0969908865' },
    datosBancarios: {
      banco: 'Banco Pichincha',
      tipoCuenta: 'AHORROS',
      numeroCuenta: '2201234567',
      titular: 'Complejo Deportivo Calceta',
    },
    politica: {
      minutosExpiracion: 15,
      horasPlazoCancelacion: 3,
      maxReservasEfectivo: 1,
      diasAnticipacion: 3,
      limitarTrasInasistencia: true,
      ...cambios,
    },
  };
}

/** RF-22 · Pestaña «Complejo» de la pantalla 16, con las validaciones de RF-03. */
describe('SeccionComplejo', () => {
  let fixture: ComponentFixture<SeccionComplejo>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SeccionComplejo], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(SeccionComplejo);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
    http.expectOne(URL_CONFIGURACION).flush(configuracion());
    await estabilizar(fixture);
  });

  afterEach(() => http.verify());

  function campo(nombre: string): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`[data-prueba="${nombre}"]`)!;
  }

  it('dada la configuración del backend, cuando abre la pestaña, entonces llena los tres bloques', () => {
    expect(campo('nombre-complejo').value).toBe('Complejo Deportivo Calceta');
    expect(campo('numero-cuenta').value).toBe('2201234567');
    expect(campo('minutos-expiracion').value).toBe('15');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Los cambios aplican a las reservas nuevas.');
  });

  it('dado un cambio en las políticas, cuando guarda, entonces envía la configuración completa y confirma', async () => {
    await escribir(fixture, 'dias-anticipacion', '5');
    await escribir(fixture, 'direccion', '  Calceta  ');
    await pulsar(fixture, 'guardar-configuracion');

    const solicitud = http.expectOne((r) => r.url === URL_CONFIGURACION && r.method === 'PUT');
    const cuerpo = solicitud.request.body as Configuracion;
    expect(cuerpo.politica.diasAnticipacion).toBe(5);
    expect(cuerpo.complejo.direccion).toBe('Calceta');
    expect(cuerpo.datosBancarios.tipoCuenta).toBe('AHORROS');
    solicitud.flush(configuracion({ diasAnticipacion: 5 }));
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cambios guardados.');
  });

  it('dado un valor fuera de rango, cuando guarda, entonces muestra el mensaje del backend y conserva lo escrito', async () => {
    await escribir(fixture, 'dias-anticipacion', '0');
    await pulsar(fixture, 'guardar-configuracion');

    responderError(
      http.expectOne((r) => r.method === 'PUT'),
      400,
      'CONFIGURACION_INVALIDA',
      'Los días de anticipación deben ser al menos 1.',
    );
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Los días de anticipación deben ser al menos 1.');
    expect(campo('dias-anticipacion').value).toBe('0');
    expect(campo('dias-anticipacion').disabled).toBe(false);
  });
});
