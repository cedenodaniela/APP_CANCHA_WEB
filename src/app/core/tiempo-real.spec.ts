import { TestBed } from '@angular/core/testing';
import { ClienteStompFalso, proveedoresDePrueba } from '../../testing/panel';
import { Sesion } from './sesion';
import { DESTINO_AVISOS, DESTINO_DISPONIBILIDAD, DESTINO_RESERVAS, ESPERA_AGRUPAR_MS, TiempoReal } from './tiempo-real';

/** RNF-14 · Canal de tiempo real del panel. */
describe('TiempoReal', () => {
  let tiempoReal: TiempoReal;
  let sesion: Sesion;
  let avisos: number;

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    ClienteStompFalso.ultimo = null;
    TestBed.configureTestingModule({ providers: proveedoresDePrueba() });
    sesion = TestBed.inject(Sesion);
    sesion.guardar({
      token: 'jwt-admin',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: { id: 1, nombre: 'Daniela', rol: 'ADMINISTRADOR' },
    });
    tiempoReal = TestBed.inject(TiempoReal);
    avisos = 0;
    tiempoReal.cambios.subscribe(() => avisos++);
  });

  afterEach(() => vi.useRealTimers());

  function cliente(): ClienteStompFalso {
    const actual = ClienteStompFalso.ultimo;
    if (!actual) {
      throw new Error('No se creó el cliente STOMP');
    }
    return actual;
  }

  it('dado que inicia, cuando conecta, entonces manda el JWT de la sesión y escucha los cambios de reservas', async () => {
    tiempoReal.iniciar();
    await cliente().conectar();

    expect(cliente().config.brokerURL).toBe('ws://localhost:8080/ws');
    expect(cliente().connectHeaders).toEqual({ Authorization: 'Bearer jwt-admin' });
    expect([...cliente().suscripciones.keys()]).toEqual([DESTINO_RESERVAS, DESTINO_DISPONIBILIDAD, DESTINO_AVISOS]);
    expect(tiempoReal.conectado()).toBe(true);
  });

  it('dado un aviso nuevo del administrador, entonces lo entrega con su contenido, sin recargar pantallas (RF-16)', async () => {
    const recibidos: string[] = [];
    tiempoReal.avisosNuevos.subscribe((aviso) => recibidos.push(aviso.titulo));
    tiempoReal.iniciar();
    await cliente().conectar();

    cliente().recibir(DESTINO_AVISOS, { id: 3, tipo: 'RESERVA_POR_CERRAR', titulo: 'Reserva por cerrar', mensaje: 'x', reservaId: 9, creadoEn: '2026-12-14T23:00:00Z', leido: false });
    cliente().suscripciones.get(DESTINO_AVISOS)?.({ body: 'no es JSON' });
    vi.advanceTimersByTime(ESPERA_AGRUPAR_MS);

    expect(recibidos).toEqual(['Reserva por cerrar']);
    expect(avisos).toBe(0);
  });

  it('dado un aviso del backend, entonces avisa a las pantallas una vez, aunque lleguen varios seguidos', async () => {
    tiempoReal.iniciar();
    await cliente().conectar();

    cliente().recibir(DESTINO_RESERVAS);
    cliente().recibir(DESTINO_RESERVAS);
    cliente().recibir(DESTINO_RESERVAS);
    vi.advanceTimersByTime(ESPERA_AGRUPAR_MS);

    expect(avisos).toBe(1);
  });

  it('dado un bloqueo creado o quitado en otro lado, entonces también avisa a las pantallas', async () => {
    tiempoReal.iniciar();
    await cliente().conectar();

    cliente().recibir(DESTINO_DISPONIBILIDAD);
    vi.advanceTimersByTime(ESPERA_AGRUPAR_MS);

    expect(avisos).toBe(1);
  });

  it('dada una conexión caída, cuando vuelve, entonces avisa un cambio para recargar lo que pudo perderse', async () => {
    tiempoReal.iniciar();
    await cliente().conectar();
    vi.advanceTimersByTime(ESPERA_AGRUPAR_MS);
    expect(avisos).toBe(0);

    cliente().caer();
    expect(tiempoReal.conectado()).toBe(false);
    await cliente().conectar();
    vi.advanceTimersByTime(ESPERA_AGRUPAR_MS);

    expect(tiempoReal.conectado()).toBe(true);
    expect(avisos).toBe(1);
  });

  it('dado que ya inició, cuando se vuelve a iniciar, entonces no abre otra conexión', () => {
    tiempoReal.iniciar();
    const primero = cliente();

    tiempoReal.iniciar();

    expect(cliente()).toBe(primero);
  });

  it('dada una sesión vencida, cuando intenta conectar, entonces no insiste', async () => {
    tiempoReal.iniciar();
    sesion.cerrar();

    await cliente().conectar();

    expect(cliente().activo).toBe(false);
    expect(tiempoReal.conectado()).toBe(false);
  });

  it('dado que se detiene, entonces cierra la conexión', async () => {
    tiempoReal.iniciar();
    await cliente().conectar();

    tiempoReal.detener();

    expect(cliente().activo).toBe(false);
    expect(tiempoReal.conectado()).toBe(false);
  });
});
