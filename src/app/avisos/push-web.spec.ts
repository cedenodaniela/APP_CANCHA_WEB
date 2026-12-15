import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { proveedoresDePrueba } from '../../testing/panel';
import { Sesion } from '../core/sesion';
import { ConfiguracionPushWeb } from './avisos-api';
import { PLATAFORMA_PUSH, PlataformaPush, PushWeb } from './push-web';

const CONFIG: ConfiguracionPushWeb = {
  activa: true,
  apiKey: 'clave',
  projectId: 'canchapp',
  messagingSenderId: '123',
  appId: '1:123:web:abc',
  vapidKey: 'BVapid',
};

/** RF-16 · Notificaciones del navegador con FCM web push (DERCAS 0.9). */
describe('PushWeb', () => {
  let push: PushWeb;
  let http: HttpTestingController;
  let plataforma: PlataformaPush & { permisoActual: NotificationPermission };

  function preparar(soportado = true, permiso: NotificationPermission = 'default'): void {
    plataforma = {
      permisoActual: permiso,
      soportado: () => soportado,
      permiso: () => plataforma.permisoActual,
      pedirPermiso: vi.fn(async () => plataforma.permisoActual),
      obtenerToken: vi.fn(async () => 'token-del-navegador'),
    };
    TestBed.configureTestingModule({
      providers: [...proveedoresDePrueba(), { provide: PLATAFORMA_PUSH, useValue: plataforma }],
    });
    TestBed.inject(Sesion).guardar({
      token: 'jwt',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: { id: 1, nombre: 'Daniela', rol: 'ADMINISTRADOR' },
    });
    push = TestBed.inject(PushWeb);
    http = TestBed.inject(HttpTestingController);
  }

  const configuracion = () => http.expectOne('http://localhost:8080/api/v1/avisos/push-web');
  const esperar = () => new Promise((listo) => setTimeout(listo));

  beforeEach(() => sessionStorage.clear());

  it('dado un navegador sin notificaciones, entonces no las ofrece ni consulta al backend', () => {
    preparar(false);
    push.iniciar();

    expect(push.estado()).toBe('no-disponible');
    http.expectNone('http://localhost:8080/api/v1/avisos/push-web');
  });

  it('dado un ambiente sin la configuración de Firebase, entonces no las ofrece', () => {
    preparar();
    push.iniciar();
    configuracion().flush({ ...CONFIG, activa: false });

    expect(push.estado()).toBe('no-disponible');
  });

  it('dado que todavía no se pidió el permiso, entonces espera al botón y no lo pide solo', () => {
    preparar();
    push.iniciar();
    configuracion().flush(CONFIG);

    expect(push.estado()).toBe('sin-activar');
    expect(plataforma.pedirPermiso).not.toHaveBeenCalled();
  });

  it('dado el botón, cuando acepta el permiso, entonces registra el token del navegador en el backend', async () => {
    preparar();
    push.iniciar();
    configuracion().flush(CONFIG);
    plataforma.permisoActual = 'granted';

    const activando = push.activar();
    await esperar();
    const registro = http.expectOne('http://localhost:8080/api/v1/dispositivos');
    expect(registro.request.body).toEqual({ token: 'token-del-navegador' });
    expect(plataforma.obtenerToken).toHaveBeenCalledWith(CONFIG);
    registro.flush(null, { status: 204, statusText: 'No Content' });
    await activando;

    expect(push.estado()).toBe('activo');
  });

  it('dado el botón, cuando niega el permiso, entonces explica cómo desbloquearlas y no registra nada', async () => {
    preparar();
    push.iniciar();
    configuracion().flush(CONFIG);
    plataforma.permisoActual = 'denied';

    await push.activar();

    expect(push.estado()).toBe('bloqueado');
    http.expectNone('http://localhost:8080/api/v1/dispositivos');
  });

  it('dado un permiso ya dado, cuando inicia sesión, entonces se registra solo y al cerrar sesión se da de baja', async () => {
    preparar(true, 'granted');
    push.iniciar();
    configuracion().flush(CONFIG);
    await esperar();
    http.expectOne('http://localhost:8080/api/v1/dispositivos').flush(null, { status: 204, statusText: 'No Content' });
    await esperar();
    expect(push.estado()).toBe('activo');

    push.darDeBaja();

    const baja = http.expectOne('http://localhost:8080/api/v1/dispositivos/baja');
    expect(baja.request.body).toEqual({ token: 'token-del-navegador' });
    expect(baja.request.headers.get('Authorization')).toBe('Bearer jwt');
  });

  it('dado un error de Firebase, entonces lo muestra y permite reintentar', async () => {
    preparar(true, 'granted');
    plataforma.obtenerToken = vi.fn(async () => {
      throw new Error('sin service worker');
    });
    push.iniciar();
    configuracion().flush(CONFIG);
    await esperar();

    expect(push.estado()).toBe('error');
  });
});
