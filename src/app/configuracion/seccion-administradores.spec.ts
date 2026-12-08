import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { environment } from '../../environments/environment';
import {
  elemento,
  escribir,
  estabilizar,
  proveedoresDePrueba,
  pulsar,
  responderError,
  textoDelDocumento,
} from '../../testing/panel';
import { Administrador } from './modelos';
import { SeccionAdministradores } from './seccion-administradores';

const URL = `${environment.apiUrl}/administradores`;

function admin(id: number, cambios: Partial<Administrador> = {}): Administrador {
  return {
    id,
    nombre: `Admin${id}`,
    apellido: 'Prueba',
    email: `admin${id}@correo.com`,
    estado: 'ACTIVA',
    invitacionVenceEn: null,
    invitacionVencida: false,
    cuentaPropia: false,
    ...cambios,
  };
}

/** RF-22 · Pestaña «Administradores» de la pantalla 16. */
describe('SeccionAdministradores', () => {
  let fixture: ComponentFixture<SeccionAdministradores>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeccionAdministradores],
      providers: proveedoresDePrueba(),
    }).compileComponents();
    fixture = TestBed.createComponent(SeccionAdministradores);
    http = TestBed.inject(HttpTestingController);
    await estabilizar(fixture);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  async function conAdministradores(...lista: Administrador[]) {
    http.expectOne(URL).flush(lista);
    await estabilizar(fixture);
  }

  function texto(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('dadas cuentas en cada estado, cuando abre la pestaña, entonces muestra el estado con texto y la invitación vencida', async () => {
    await conAdministradores(
      admin(1, { cuentaPropia: true }),
      admin(2, { estado: 'INVITADA', invitacionVencida: true }),
      admin(3, { estado: 'INACTIVA' }),
    );

    expect(elemento('estado-1')?.textContent).toContain('Activa');
    expect(elemento('estado-2')?.textContent).toContain('Invitada');
    expect(elemento('estado-2')?.textContent).toContain('La invitación venció. Reenvíala.');
    expect(elemento('estado-3')?.textContent).toContain('Inactiva');
    expect(texto()).toContain('Tu cuenta');
  });

  it('dada la cuenta propia, cuando ve la lista, entonces no ofrece desactivarla', async () => {
    await conAdministradores(admin(1, { cuentaPropia: true }), admin(2));

    expect(elemento('desactivar-1')).toBeNull();
    expect(elemento('desactivar-2')).not.toBeNull();
  });

  it('dado un correo nuevo, cuando invita, entonces envía nombre, apellido y correo, muestra el mensaje y recarga', async () => {
    await conAdministradores(admin(1, { cuentaPropia: true }));

    await pulsar(fixture, 'invitar-administrador');
    await escribir(fixture, 'nombre-admin', ' Luis ');
    await escribir(fixture, 'apellido-admin', 'Mora');
    await escribir(fixture, 'correo-admin', 'luis@correo.com');
    await pulsar(fixture, 'enviar-invitacion');

    const solicitud = http.expectOne((r) => r.url === URL && r.method === 'POST');
    expect(solicitud.request.body).toEqual({ nombre: 'Luis', apellido: 'Mora', email: 'luis@correo.com' });
    solicitud.flush({
      administrador: admin(9, { estado: 'INVITADA' }),
      correoEnviado: true,
      mensaje: 'Enviamos la invitación a luis@correo.com. El enlace vence en 30 minutos.',
    });
    await estabilizar(fixture);
    await conAdministradores(admin(1, { cuentaPropia: true }), admin(9, { estado: 'INVITADA' }));

    expect(texto()).toContain('Enviamos la invitación a luis@correo.com.');
    expect(elemento('estado-9')?.textContent).toContain('Invitada');
  });

  it('dado un correo ya registrado, cuando invita, entonces el diálogo muestra el mensaje del backend', async () => {
    await conAdministradores(admin(1));

    await pulsar(fixture, 'invitar-administrador');
    await escribir(fixture, 'nombre-admin', 'Ana');
    await escribir(fixture, 'apellido-admin', 'Pérez');
    await escribir(fixture, 'correo-admin', 'ana@correo.com');
    await pulsar(fixture, 'enviar-invitacion');
    responderError(http.expectOne(URL), 409, 'CORREO_YA_REGISTRADO', 'Ya existe una cuenta con ese correo.');
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('Ya existe una cuenta con ese correo.');
  });

  it('dado que el correo no salió, cuando invita, entonces lo avisa como error para que se reenvíe', async () => {
    await conAdministradores(admin(1));

    await pulsar(fixture, 'invitar-administrador');
    await pulsar(fixture, 'enviar-invitacion');
    http.expectOne(URL).flush({
      administrador: admin(9, { estado: 'INVITADA' }),
      correoEnviado: false,
      mensaje: 'No pudimos enviar el correo a luis@correo.com.',
    });
    await estabilizar(fixture);
    await conAdministradores(admin(1), admin(9, { estado: 'INVITADA', invitacionVencida: true }));

    expect((fixture.nativeElement as HTMLElement).querySelector('cw-aviso[role="alert"]')).not.toBeNull();
    expect(texto()).toContain('No pudimos enviar el correo a luis@correo.com.');
  });

  it('dada una invitación vencida, cuando la reenvía, entonces actualiza la fila y muestra el mensaje', async () => {
    await conAdministradores(admin(2, { estado: 'INVITADA', invitacionVencida: true }));

    await pulsar(fixture, 'reenviar-2');
    http.expectOne(`${URL}/2/invitacion`).flush({
      administrador: admin(2, { estado: 'INVITADA', invitacionVenceEn: '2026-12-08T15:30:00Z' }),
      correoEnviado: true,
      mensaje: 'Enviamos la invitación a admin2@correo.com. El enlace vence en 30 minutos.',
    });
    await estabilizar(fixture);

    expect(texto()).toContain('Enviamos la invitación a admin2@correo.com.');
    expect(elemento('estado-2')?.textContent).toContain('La invitación vence el');
  });

  it('dada otra cuenta activa, cuando la desactiva, entonces pide confirmación y solo envía si acepta', async () => {
    await conAdministradores(admin(1, { cuentaPropia: true }), admin(2));

    await pulsar(fixture, 'desactivar-2');
    expect(textoDelDocumento()).toContain('Admin2 Prueba ya no podrá iniciar sesión');
    http.expectNone(`${URL}/2/estado`);
    await pulsar(fixture, 'aceptar-confirmacion');

    const solicitud = http.expectOne(`${URL}/2/estado`);
    expect(solicitud.request.body).toEqual({ activo: false });
    solicitud.flush(admin(2, { estado: 'INACTIVA' }));
    await estabilizar(fixture);

    expect(elemento('estado-2')?.textContent).toContain('Inactiva');
    expect(texto()).toContain('Se desactivó la cuenta de Admin2 Prueba.');
  });

  it('dado el último administrador activo, cuando lo desactiva, entonces muestra el mensaje del backend', async () => {
    await conAdministradores(admin(1, { cuentaPropia: true }), admin(2));

    await pulsar(fixture, 'desactivar-2');
    await pulsar(fixture, 'aceptar-confirmacion');
    responderError(
      http.expectOne(`${URL}/2/estado`),
      409,
      'ULTIMO_ADMINISTRADOR',
      'No se puede desactivar el último administrador activo.',
    );
    await estabilizar(fixture);

    expect(texto()).toContain('No se puede desactivar el último administrador activo.');
    expect(elemento('estado-2')?.textContent).toContain('Activa');
  });

  it('dada una cuenta inactiva, cuando la reactiva, entonces la envía sin confirmar', async () => {
    await conAdministradores(admin(3, { estado: 'INACTIVA' }));

    await pulsar(fixture, 'reactivar-3');

    const solicitud = http.expectOne(`${URL}/3/estado`);
    expect(solicitud.request.body).toEqual({ activo: true });
    solicitud.flush(admin(3));
    await estabilizar(fixture);
    expect(texto()).toContain('Se reactivó la cuenta de Admin3 Prueba.');
  });
});
