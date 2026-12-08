import { Location } from '@angular/common';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { environment } from '../../environments/environment';
import { elemento, escribir, estabilizar, proveedoresDePrueba, pulsar, responderError } from '../../testing/panel';
import { CrearContrasena, ENLACE_INCOMPLETO, NO_COINCIDEN } from './crear-contrasena';

const URL_RESTABLECER = `${environment.apiUrl}/auth/recuperacion/restablecer`;

/** RF-22 · Página donde el administrador invitado crea su contraseña (mecanismo de RF-02). */
describe('CrearContrasena', () => {
  let fixture: ComponentFixture<CrearContrasena>;
  let http: HttpTestingController;

  async function abrir(token: string | null) {
    await TestBed.configureTestingModule({
      imports: [CrearContrasena],
      providers: [
        ...proveedoresDePrueba(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(token ? { token } : {}) } },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CrearContrasena);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  }

  afterEach(() => http.verify());

  function texto(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('dado un enlace con token, cuando crea la contraseña, entonces la envía con el token y ofrece iniciar sesión', async () => {
    await abrir('token-invitacion');

    await escribir(fixture, 'contrasena-nueva', 'clave-segura');
    await escribir(fixture, 'contrasena-confirmacion', 'clave-segura');
    await pulsar(fixture, 'crear-contrasena');

    const solicitud = http.expectOne(URL_RESTABLECER);
    expect(solicitud.request.body).toEqual({ token: 'token-invitacion', password: 'clave-segura' });
    solicitud.flush(null, { status: 204, statusText: 'No Content' });
    await estabilizar(fixture);

    expect(texto()).toContain('Contraseña creada');
    expect(elemento('ir-a-iniciar-sesion')).not.toBeNull();
  });

  it('dado un enlace con token, cuando se abre, entonces quita el token de la barra de direcciones', async () => {
    const spy = vi.spyOn(Location.prototype, 'replaceState');
    await abrir('token-invitacion');

    expect(spy).toHaveBeenCalledWith('/crear-contrasena');
    spy.mockRestore();
  });

  it('dadas dos contraseñas distintas, cuando la crea, entonces avisa y no envía nada', async () => {
    await abrir('token-invitacion');

    await escribir(fixture, 'contrasena-nueva', 'clave-segura');
    await escribir(fixture, 'contrasena-confirmacion', 'otra-clave');
    await pulsar(fixture, 'crear-contrasena');

    http.expectNone(URL_RESTABLECER);
    expect(texto()).toContain(NO_COINCIDEN);
  });

  it('dado un enlace vencido, cuando crea la contraseña, entonces muestra el mensaje del backend', async () => {
    await abrir('token-viejo');

    await escribir(fixture, 'contrasena-nueva', 'clave-segura');
    await escribir(fixture, 'contrasena-confirmacion', 'clave-segura');
    await pulsar(fixture, 'crear-contrasena');
    responderError(
      http.expectOne(URL_RESTABLECER),
      400,
      'ENLACE_INVALIDO',
      'El enlace no es válido o ya venció. Solicita uno nuevo.',
    );
    await estabilizar(fixture);

    expect(texto()).toContain('El enlace no es válido o ya venció.');
    expect(texto()).toContain('reenvíe la invitación');
  });

  it('dado un enlace sin token, cuando se abre, entonces explica que está incompleto y no muestra el formulario', async () => {
    await abrir(null);

    expect(texto()).toContain(ENLACE_INCOMPLETO);
    expect(elemento('crear-contrasena')).toBeNull();
  });
});
