import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RUTA_INICIO_SESION } from '../core/interceptor-jwt';
import { Sesion } from '../core/sesion';
import { DESTINO_AVISOS } from '../core/tiempo-real';
import { HttpTestingController } from '@angular/common/http/testing';
import { ClienteStompFalso, elemento, estabilizar, proveedoresDePrueba, pulsar, textoDelDocumento } from '../../testing/panel';
import { Marco } from './marco';

/** Marco de las pantallas con sesión del panel (RF-18). */
describe('Marco', () => {
  let fixture: ComponentFixture<Marco>;
  let sesion: Sesion;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({ imports: [Marco], providers: proveedoresDePrueba() }).compileComponents();
    sesion = TestBed.inject(Sesion);
    sesion.guardar({
      token: 'jwt',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: { id: 1, nombre: 'Daniela', rol: 'ADMINISTRADOR' },
    });
    fixture = TestBed.createComponent(Marco);
    await estabilizar(fixture);
  });

  it('dado un administrador, cuando ve el panel, entonces muestra su nombre y las secciones', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent;
    expect(texto).toContain('Daniela');
    expect(texto).toContain('Tablero');
    expect(texto).toContain('Canchas y tarifas');
    expect(texto).toContain('Reportes');
    expect(texto).toContain('Configuración');
    expect(texto).toContain('Mi perfil');
  });

  it('dado un administrador que cambió su nombre en «Mi perfil», entonces la barra muestra el nuevo (RF-24)', async () => {
    sesion.actualizarNombre('Dani');
    await estabilizar(fixture);

    expect(elemento('ir-a-perfil')?.textContent).toContain('Dani');
    expect(elemento('ir-a-perfil')?.getAttribute('href')).toBe('/perfil');
  });

  it('dado un administrador, cuando cierra sesión, entonces descarta el token y vuelve al inicio de sesión', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    await pulsar(fixture, 'cerrar-sesion');

    expect(sesion.token()).toBeNull();
    expect(navegar).toHaveBeenCalledWith(RUTA_INICIO_SESION);
    expect(ClienteStompFalso.ultimo?.activo).toBe(false);
  });

  it('dado el panel abierto, entonces se conecta al tiempo real y muestra «En vivo» mientras dure la conexión', async () => {
    expect(ClienteStompFalso.ultimo?.activo).toBe(true);
    expect(elemento('sin-conexion')?.textContent).toContain('Sin conexión');

    await ClienteStompFalso.ultimo?.conectar();
    await estabilizar(fixture);
    expect(elemento('en-vivo')?.textContent).toContain('En vivo');

    ClienteStompFalso.ultimo?.caer();
    await estabilizar(fixture);
    expect(elemento('sin-conexion')).not.toBeNull();
  });

  it('dado que hay avisos sin leer, entonces la campana muestra cuántos y lleva a la bandeja (RF-16)', async () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/avisos/no-leidos').flush({ noLeidos: 3 });
    await estabilizar(fixture);

    const campana = elemento('ir-a-avisos');
    expect(campana?.getAttribute('aria-label')).toBe('Avisos, 3 sin leer');
    expect(campana?.textContent).toContain('3');
    expect(campana?.getAttribute('href')).toBe('/avisos');
  });

  it('dado un aviso nuevo en vivo, entonces aparece flotando y «Ver» lo marca leído y abre donde se atiende (RF-16)', async () => {
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/avisos/no-leidos').flush({ noLeidos: 0 });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await ClienteStompFalso.ultimo?.conectar();

    ClienteStompFalso.ultimo?.recibir(DESTINO_AVISOS, {
      id: 8, tipo: 'COMPROBANTE_POR_VERIFICAR', titulo: 'Comprobante por verificar',
      mensaje: 'Ana subió su comprobante.', reservaId: 4, creadoEn: '2026-12-14T23:00:00Z', leido: false,
    });
    await estabilizar(fixture);

    expect(textoDelDocumento()).toContain('Comprobante por verificar: Ana subió su comprobante.');
    expect(elemento('ir-a-avisos')?.getAttribute('aria-label')).toBe('Avisos, 1 sin leer');

    const ver = [...document.querySelectorAll<HTMLButtonElement>('.aviso-flotante button')].find((b) =>
      b.textContent?.includes('Ver'));
    ver?.click();
    await estabilizar(fixture);

    http.expectOne('http://localhost:8080/api/v1/avisos/8/leido').flush(null);
    expect(navegar).toHaveBeenCalledWith('/comprobantes');
  });
});

