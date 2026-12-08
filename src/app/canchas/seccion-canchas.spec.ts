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
import { Cancha } from './modelos';
import { SeccionCanchas } from './seccion-canchas';

const API = environment.apiUrl;

function cancha(id: number, cambios: Partial<Cancha> = {}): Cancha {
  return { id, nombre: `Cancha ${id}`, tipoCesped: 'Sintético', anchoMetros: 30, largoMetros: 50, activa: true, ...cambios };
}

/** RF-21 · Pestaña «Canchas» de la pantalla 15, con las reglas de RF-04. */
describe('SeccionCanchas', () => {
  let fixture: ComponentFixture<SeccionCanchas>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SeccionCanchas], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(SeccionCanchas);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  async function conCanchas(...canchas: Cancha[]) {
    http.expectOne(`${API}/canchas`).flush(canchas);
    await estabilizar(fixture);
  }

  it('dadas las canchas del complejo, cuando abre la pestaña, entonces las lista con su estado en texto', async () => {
    await conCanchas(cancha(1), cancha(2, { activa: false }));

    const texto = (fixture.nativeElement as HTMLElement).textContent;
    expect(texto).toContain('Cancha 1');
    expect(texto).toContain('30 × 50 m');
    expect(texto).toContain('Activa');
    expect(texto).toContain('Inactiva');
  });

  it('dada una cancha con reservas activas, cuando la desactiva, entonces muestra el aviso del backend y solo confirma si acepta', async () => {
    await conCanchas(cancha(1));

    await pulsar(fixture, 'desactivar-1');
    const primera = http.expectOne(`${API}/canchas/1/estado`);
    expect(primera.request.body).toEqual({ activa: false, confirmar: false });
    responderError(primera, 409, 'RESERVAS_ACTIVAS', 'La cancha tiene 2 reservas activas.');
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('La cancha tiene 2 reservas activas.');
    await pulsar(fixture, 'aceptar-confirmacion');
    const segunda = http.expectOne(`${API}/canchas/1/estado`);
    expect(segunda.request.body).toEqual({ activa: false, confirmar: true });
    segunda.flush(cancha(1, { activa: false }));
    await estabilizar(fixture);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cancha 1 quedó inactiva.');
  });

  it('dado el aviso de reservas activas, cuando cancela, entonces la cancha sigue activa', async () => {
    await conCanchas(cancha(1));

    await pulsar(fixture, 'desactivar-1');
    responderError(http.expectOne(`${API}/canchas/1/estado`), 409, 'RESERVAS_ACTIVAS', 'La cancha tiene 2 reservas activas.');
    await estabilizar(fixture);
    await pulsar(fixture, 'cancelar-confirmacion');

    http.expectNone(`${API}/canchas/1/estado`);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Activa');
  });

  it('dada una cancha inactiva, cuando la activa, entonces la envía sin confirmar', async () => {
    await conCanchas(cancha(2, { activa: false }));

    await pulsar(fixture, 'activar-2');

    const solicitud = http.expectOne(`${API}/canchas/2/estado`);
    expect(solicitud.request.body).toEqual({ activa: true, confirmar: false });
    solicitud.flush(cancha(2));
    await estabilizar(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cancha 2 quedó activa.');
  });

  it('dado un nombre repetido, cuando crea la cancha, entonces el formulario muestra el mensaje del backend', async () => {
    await conCanchas(cancha(1));

    await pulsar(fixture, 'nueva-cancha');
    await escribir(fixture, 'nombre', ' Cancha 1 ');
    await escribir(fixture, 'cesped', 'Sintético');
    await escribir(fixture, 'ancho', '30');
    await escribir(fixture, 'largo', '50');
    await pulsar(fixture, 'guardar-cancha');

    const solicitud = http.expectOne(`${API}/canchas`);
    expect(solicitud.request.method).toBe('POST');
    expect(solicitud.request.body).toEqual({ nombre: 'Cancha 1', tipoCesped: 'Sintético', anchoMetros: 30, largoMetros: 50 });
    responderError(solicitud, 409, 'CANCHA_REPETIDA', 'Ya existe una cancha con ese nombre.');
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('Ya existe una cancha con ese nombre.');
  });
});
