import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RUTA_INICIO_SESION } from '../core/interceptor-jwt';
import { Sesion } from '../core/sesion';
import { ClienteStompFalso, elemento, estabilizar, proveedoresDePrueba, pulsar } from '../../testing/panel';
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
});
