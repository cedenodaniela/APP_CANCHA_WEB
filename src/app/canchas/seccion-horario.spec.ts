import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { estabilizar, proveedoresDePrueba, pulsar, responderError } from '../../testing/panel';
import { DiaHorario, DIAS } from './modelos';
import { SeccionHorario } from './seccion-horario';

const URL_HORARIO = `${environment.apiUrl}/horario`;

function semana(): DiaHorario[] {
  return DIAS.map((dia) =>
    dia === 'DOMINGO'
      ? { dia, abierto: false, apertura: '10:00', cierre: '24:00' }
      : { dia, abierto: true, apertura: '10:00', cierre: '24:00' },
  );
}

/** RF-21 · Pestaña «Horario» de la pantalla 15, con las reglas de RF-05. */
describe('SeccionHorario', () => {
  let fixture: ComponentFixture<SeccionHorario>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SeccionHorario], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(SeccionHorario);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
    http.expectOne(URL_HORARIO).flush({ dias: [...semana()].reverse() });
    await estabilizar(fixture);
  });

  afterEach(() => http.verify());

  it('dado el horario del backend, cuando abre la pestaña, entonces muestra los días de lunes a domingo', () => {
    const dias = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.dia__nombre')].map((d) => d.textContent);
    expect(dias).toEqual(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sin atención');
  });

  it('dado un día cerrado, cuando guarda, entonces lo envía sin horas y confirma el cambio', async () => {
    await pulsar(fixture, 'guardar-horario');

    const solicitud = http.expectOne((r) => r.url === URL_HORARIO && r.method === 'PUT');
    const domingo = (solicitud.request.body as { dias: DiaHorario[] }).dias.find((d) => d.dia === 'DOMINGO');
    expect(domingo).toEqual({ dia: 'DOMINGO', abierto: false, apertura: null, cierre: null });
    solicitud.flush({ dias: semana() });
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Se guardó el horario de atención.');
  });

  it('dado un horario inválido, cuando guarda, entonces muestra el mensaje del backend', async () => {
    await pulsar(fixture, 'guardar-horario');

    responderError(
      http.expectOne((r) => r.method === 'PUT'),
      400,
      'HORARIO_INVALIDO',
      'El lunes la apertura debe ser antes del cierre.',
    );
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('El lunes la apertura debe ser antes del cierre.');
  });
});
