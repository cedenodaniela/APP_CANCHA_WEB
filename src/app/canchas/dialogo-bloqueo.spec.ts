import { HttpTestingController } from '@angular/common/http/testing';
import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../environments/environment';
import { hoyEnElComplejo } from '../core/zona-horaria';
import {
  elemento,
  escribir,
  estabilizar,
  proveedoresDePrueba,
  pulsar,
  responderError,
  textoDelDocumento,
} from '../../testing/panel';
import { DialogoBloqueo } from './dialogo-bloqueo';
import { Bloqueo, Cancha } from './modelos';

const URL_BLOQUEOS = `${environment.apiUrl}/bloqueos`;
const CANCHAS: Cancha[] = [
  { id: 1, nombre: 'Cancha 1', tipoCesped: 'Sintético', anchoMetros: 30, largoMetros: 50, activa: true },
];

/** Abre el diálogo como lo hace la pestaña de bloqueos. */
@Component({ template: '' })
class Anfitrion {
  readonly dialogo = inject(MatDialog);
  abrir(): MatDialogRef<DialogoBloqueo, Bloqueo> {
    return this.dialogo.open(DialogoBloqueo, { data: CANCHAS });
  }
}

/** RF-21 · Si un bloqueo cae sobre una reserva activa, el panel avisa antes de guardarlo. */
describe('DialogoBloqueo', () => {
  let fixture: ComponentFixture<Anfitrion>;
  let http: HttpTestingController;
  let ref: MatDialogRef<DialogoBloqueo, Bloqueo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Anfitrion], providers: proveedoresDePrueba() }).compileComponents();
    fixture = TestBed.createComponent(Anfitrion);
    http = TestBed.inject(HttpTestingController);
    ref = fixture.componentInstance.abrir();
    await estabilizar(fixture);
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  it('dado el formulario nuevo, cuando se abre, entonces propone hoy en el complejo', () => {
    expect(elemento<HTMLInputElement>('fecha')?.value).toBe(hoyEnElComplejo());
  });

  it('dado un horario con reservas activas, cuando bloquea, entonces avisa antes y guarda solo al confirmar', async () => {
    const cerrado = vi.fn();
    ref.afterClosed().subscribe(cerrado);
    await escribir(fixture, 'motivo', ' Mantenimiento ');
    await pulsar(fixture, 'guardar-bloqueo');

    const primera = http.expectOne(URL_BLOQUEOS);
    expect(primera.request.body).toEqual({
      canchaId: null,
      fecha: hoyEnElComplejo(),
      inicio: '10:00',
      fin: '12:00',
      motivo: 'Mantenimiento',
      confirmar: false,
    });
    responderError(primera, 409, 'RESERVAS_ACTIVAS', 'Hay 1 reserva activa en ese horario.');
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('Hay 1 reserva activa en ese horario.');
    await pulsar(fixture, 'aceptar-confirmacion');
    const segunda = http.expectOne(URL_BLOQUEOS);
    expect(segunda.request.body).toMatchObject({ confirmar: true });
    const creado: Bloqueo = { id: 3, canchaId: null, fecha: hoyEnElComplejo(), inicio: '10:00', fin: '12:00', motivo: 'Mantenimiento' };
    segunda.flush(creado);
    await estabilizar(fixture);

    expect(cerrado).toHaveBeenCalledWith(creado);
  });

  it('dado el aviso de reservas activas, cuando lo cancela, entonces no bloquea', async () => {
    await escribir(fixture, 'motivo', 'Torneo');
    await pulsar(fixture, 'guardar-bloqueo');
    responderError(http.expectOne(URL_BLOQUEOS), 409, 'RESERVAS_ACTIVAS', 'Hay 1 reserva activa en ese horario.');
    await estabilizar(fixture);

    await pulsar(fixture, 'cancelar-confirmacion');

    http.expectNone(URL_BLOQUEOS);
  });
});
