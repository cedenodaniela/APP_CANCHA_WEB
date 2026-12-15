import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AvisoPanel } from '../core/modelos';
import { estabilizar, elemento, proveedoresDePrueba, pulsar } from '../../testing/panel';
import { AvisosEstado } from './avisos-estado';
import { AvisosPagina } from './avisos-pagina';
import { PLATAFORMA_PUSH } from './push-web';

const BASE = 'http://localhost:8080/api/v1';

function aviso(id: number, cambios: Partial<AvisoPanel> = {}): AvisoPanel {
  return {
    id,
    tipo: 'RESERVA_POR_CERRAR',
    titulo: 'Reserva por cerrar',
    mensaje: 'Cancha 1 terminó sin pago registrado.',
    reservaId: 4,
    creadoEn: '2026-12-14T23:00:00Z',
    leido: false,
    ...cambios,
  };
}

/** RF-16 · Bandeja de avisos del panel (DERCAS 0.9). */
describe('AvisosPagina', () => {
  let fixture: ComponentFixture<AvisosPagina>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AvisosPagina],
      providers: [
        ...proveedoresDePrueba(),
        // Sin notificaciones del navegador en las pruebas de la bandeja.
        {
          provide: PLATAFORMA_PUSH,
          useValue: { soportado: () => false, permiso: () => 'default', pedirPermiso: vi.fn(), obtenerToken: vi.fn() },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AvisosPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('dados avisos, entonces los lista con fecha en Guayaquil, marca los nuevos con texto y actualiza la campana', async () => {
    http.expectOne(`${BASE}/avisos?pagina=0&tamano=20`).flush({
      avisos: [aviso(2), aviso(1, { leido: true, tipo: 'NUEVA_RESERVA', titulo: 'Nueva reserva' })],
      pagina: 0,
      tamano: 20,
      total: 2,
      noLeidos: 1,
    });
    await estabilizar(fixture);

    expect(texto()).toContain('Reserva por cerrar');
    expect(texto()).toContain('Nueva reserva');
    expect(elemento('aviso-2')?.textContent).toContain('Nuevo');
    expect(elemento('aviso-1')?.textContent).not.toContain('Nuevo');
    expect(elemento('aviso-2')?.textContent).toContain('18:00');
    expect(TestBed.inject(AvisosEstado).noLeidos()).toBe(1);
    expect(elemento('push-no-disponible')).not.toBeNull();
  });

  it('dado un aviso sin leer, cuando lo abre, entonces lo marca leído y va a la pantalla donde se atiende', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    http.expectOne(`${BASE}/avisos?pagina=0&tamano=20`).flush({ avisos: [aviso(2)], pagina: 0, tamano: 20, total: 1, noLeidos: 1 });
    await estabilizar(fixture);

    await pulsar(fixture, 'aviso-2');

    http.expectOne(`${BASE}/avisos/2/leido`).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(`${BASE}/avisos/no-leidos`).flush({ noLeidos: 0 });
    expect(navegar).toHaveBeenCalledWith('/tablero');
  });

  it('dados avisos sin leer, cuando marca todos, entonces el backend los marca y la lista se recarga', async () => {
    http.expectOne(`${BASE}/avisos?pagina=0&tamano=20`).flush({ avisos: [aviso(2)], pagina: 0, tamano: 20, total: 1, noLeidos: 1 });
    await estabilizar(fixture);

    await pulsar(fixture, 'marcar-todos');

    http.expectOne(`${BASE}/avisos/leidos`).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(`${BASE}/avisos?pagina=0&tamano=20`).flush({
      avisos: [aviso(2, { leido: true })], pagina: 0, tamano: 20, total: 1, noLeidos: 0,
    });
    await estabilizar(fixture);
    expect(elemento('aviso-2')?.textContent).not.toContain('Nuevo');
    expect((elemento('marcar-todos') as HTMLButtonElement).disabled).toBe(true);
  });

  it('dado que no hay avisos, entonces lo dice', async () => {
    http.expectOne(`${BASE}/avisos?pagina=0&tamano=20`).flush({ avisos: [], pagina: 0, tamano: 20, total: 0, noLeidos: 0 });
    await estabilizar(fixture);

    expect(texto()).toContain('Todavía no tienes avisos.');
  });
});
