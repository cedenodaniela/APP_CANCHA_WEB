import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { avisarCambioDeReserva, estabilizar, proveedoresDePrueba } from '../../testing/panel';
import { Bloqueo, Cancha } from './modelos';
import { SeccionBloqueos } from './seccion-bloqueos';

const API = environment.apiUrl;
const CANCHAS: Cancha[] = [
  { id: 1, nombre: 'Cancha 1', tipoCesped: 'Sintético', anchoMetros: 30, largoMetros: 50, activa: true },
];

function bloqueo(id: number, motivo: string): Bloqueo {
  return { id, canchaId: 1, fecha: '2026-12-20', inicio: '10:00', fin: '12:00', motivo };
}

/** RF-21 · Pestaña «Bloqueos» de la pantalla 15, con el tiempo real de RNF-14. */
describe('SeccionBloqueos', () => {
  let fixture: ComponentFixture<SeccionBloqueos>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SeccionBloqueos], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(SeccionBloqueos);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => http.verify());

  async function responder(bloqueos: Bloqueo[]) {
    http.expectOne(`${API}/bloqueos`).flush(bloqueos);
    http.expectOne(`${API}/canchas`).flush(CANCHAS);
    await estabilizar(fixture);
  }

  function texto(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('dados los bloqueos del backend, entonces los muestra con su cancha y motivo', async () => {
    await responder([bloqueo(1, 'Mantenimiento')]);

    expect(texto()).toContain('Cancha 1');
    expect(texto()).toContain('Mantenimiento');
  });

  it('dado un bloqueo creado por otro administrador, entonces aparece sin recargar ni ocultar la tabla (RNF-14)', async () => {
    await responder([bloqueo(1, 'Mantenimiento')]);

    await avisarCambioDeReserva(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.cargando')).toBeNull();
    await responder([bloqueo(1, 'Mantenimiento'), bloqueo(2, 'Torneo escolar')]);
    expect(texto()).toContain('Torneo escolar');
  });
});
