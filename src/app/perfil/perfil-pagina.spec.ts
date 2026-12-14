import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { Sesion } from '../core/sesion';
import { elemento, escribir, estabilizar, proveedoresDePrueba, pulsar, responderError } from '../../testing/panel';
import { Perfil } from './perfil-api';
import { PerfilPagina } from './perfil-pagina';

const URL = `${environment.apiUrl}/usuarios/me`;

function perfil(cambios: Partial<Perfil> = {}): Perfil {
  return {
    id: 1,
    nombre: 'Daniela',
    apellido: 'Cedeño',
    email: 'admin@canchapp.ec',
    telefono: '0969908865',
    rol: 'ADMINISTRADOR',
    cuentaCreadaEl: '2026-12-01',
    ...cambios,
  };
}

/** RF-24 · «Mi perfil» del administrador en el panel (pantalla 19, DERCAS 0.7). */
describe('PerfilPagina', () => {
  let fixture: ComponentFixture<PerfilPagina>;
  let http: HttpTestingController;
  let sesion: Sesion;

  async function abrir(respuesta: Perfil = perfil()) {
    http.expectOne(URL).flush(respuesta);
    await estabilizar(fixture);
  }

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({ imports: [PerfilPagina], providers: proveedoresDePrueba() }).compileComponents();
    sesion = TestBed.inject(Sesion);
    sesion.guardar({
      token: 'jwt',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: { id: 1, nombre: 'Daniela', rol: 'ADMINISTRADOR' },
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PerfilPagina);
    await estabilizar(fixture);
  });

  afterEach(() => http.verify());

  function texto(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('dado un administrador, cuando abre su perfil, entonces ve sus datos y desde cuándo administra', async () => {
    await abrir();

    expect(elemento('nombre-completo')?.textContent).toContain('Daniela Cedeño');
    expect(elemento('correo')?.textContent).toContain('admin@canchapp.ec');
    expect(elemento('cuenta-desde')?.textContent).toContain('Administrador desde diciembre de 2026');
    expect(elemento<HTMLInputElement>('telefono')?.value).toBe('0969908865');
    // El correo no es un campo editable.
    expect(document.querySelector('input[type="email"], [data-prueba="correo"] input')).toBeNull();
    // El administrador no tiene saldo ni pago en efectivo.
    expect(texto()).not.toContain('Saldo');
  });

  it('dado que el backend no responde, entonces muestra el error en lugar del formulario', async () => {
    responderError(http.expectOne(URL), 500, 'ERROR_INTERNO', 'No se pudo cargar tu perfil.');
    await estabilizar(fixture);

    expect(texto()).toContain('No se pudo cargar tu perfil.');
    expect(elemento('guardar-datos')).toBeNull();
  });

  it('dado su perfil, cuando edita sus datos, entonces los envía sin espacios y actualiza el nombre de la sesión', async () => {
    await abrir();

    await escribir(fixture, 'nombre', '  Dani  ');
    await escribir(fixture, 'telefono', '0991112222');
    await pulsar(fixture, 'guardar-datos');
    const solicitud = http.expectOne(URL);
    expect(solicitud.request.method).toBe('PATCH');
    expect(solicitud.request.body).toEqual({ nombre: 'Dani', apellido: 'Cedeño', telefono: '0991112222' });
    solicitud.flush(perfil({ nombre: 'Dani', telefono: '0991112222' }));
    await estabilizar(fixture);

    expect(texto()).toContain('Tus datos se guardaron.');
    expect(elemento('nombre-completo')?.textContent).toContain('Dani Cedeño');
    expect(sesion.usuario()?.nombre).toBe('Dani');
    expect(sesion.token()).toBe('jwt');
  });

  it('dados datos inválidos, cuando guarda, entonces muestra el mensaje del backend y no cambia la sesión', async () => {
    await abrir();

    await escribir(fixture, 'telefono', '12');
    await pulsar(fixture, 'guardar-datos');
    responderError(http.expectOne(URL), 400, 'DATOS_INVALIDOS', 'El teléfono debe tener 10 dígitos.');
    await estabilizar(fixture);

    expect(texto()).toContain('El teléfono debe tener 10 dígitos.');
    expect(sesion.usuario()?.nombre).toBe('Daniela');
  });

  it('dada la contraseña actual y la nueva repetida, cuando la cambia, entonces la envía, guarda el token nuevo y limpia el formulario', async () => {
    await abrir();

    await escribir(fixture, 'contrasena-actual', 'Vieja1234');
    await escribir(fixture, 'contrasena-nueva', 'Nueva1234');
    await escribir(fixture, 'contrasena-confirmacion', 'Nueva1234');
    await pulsar(fixture, 'cambiar-contrasena');
    const solicitud = http.expectOne(`${URL}/contrasena`);
    expect(solicitud.request.method).toBe('PUT');
    expect(solicitud.request.body).toEqual({ actual: 'Vieja1234', nueva: 'Nueva1234' });
    const expiraEn = new Date(Date.now() + 3_600_000).toISOString();
    solicitud.flush({ token: 'jwt-nuevo', expiraEn, usuario: { id: 1, nombre: 'Daniela', rol: 'ADMINISTRADOR' } });
    await estabilizar(fixture);

    expect(texto()).toContain('Tu contraseña cambió.');
    expect(texto()).toContain('Se cerraron las sesiones abiertas en otros dispositivos.');
    // Sigue dentro con el token nuevo: el anterior ya no sirve (DERCAS 0.8).
    expect(sesion.token()).toBe('jwt-nuevo');
    expect(elemento<HTMLInputElement>('contrasena-actual')?.value).toBe('');
    expect(elemento<HTMLInputElement>('contrasena-nueva')?.value).toBe('');
  });

  it('dada una confirmación distinta, cuando la cambia, entonces avisa sin llamar al backend', async () => {
    await abrir();

    await escribir(fixture, 'contrasena-actual', 'Vieja1234');
    await escribir(fixture, 'contrasena-nueva', 'Nueva1234');
    await escribir(fixture, 'contrasena-confirmacion', 'Otra1234');
    await pulsar(fixture, 'cambiar-contrasena');

    http.expectNone(`${URL}/contrasena`);
    expect(texto()).toContain('Las contraseñas no coinciden.');
  });

  it('dada una contraseña actual incorrecta, entonces muestra el error y la sesión sigue abierta', async () => {
    await abrir();

    await escribir(fixture, 'contrasena-actual', 'Mala1234');
    await escribir(fixture, 'contrasena-nueva', 'Nueva1234');
    await escribir(fixture, 'contrasena-confirmacion', 'Nueva1234');
    await pulsar(fixture, 'cambiar-contrasena');
    responderError(http.expectOne(`${URL}/contrasena`), 400, 'CONTRASENA_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta.');
    await estabilizar(fixture);

    expect(texto()).toContain('La contraseña actual no es correcta.');
    expect(sesion.token()).toBe('jwt');
    expect(elemento<HTMLInputElement>('contrasena-nueva')?.value).toBe('Nueva1234');
  });
});
