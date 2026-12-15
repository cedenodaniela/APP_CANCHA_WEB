import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { Client, StompConfig } from '@stomp/stompjs';
import { debounceTime, Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { AvisoPanel } from './modelos';
import { Sesion } from './sesion';

/** Destino del backend con los cambios de reservas y comprobantes; solo para administradores. */
export const DESTINO_RESERVAS = '/topic/administracion/reservas';

/** Destino con los cambios de horario de un día: reservas y también bloqueos (RF-05, RF-21). */
export const DESTINO_DISPONIBILIDAD = '/topic/disponibilidad';

/** Destino de usuario con cada aviso nuevo del administrador (RF-16, DERCAS 0.9). */
export const DESTINO_AVISOS = '/user/queue/avisos';

/** Varios cambios seguidos (por ejemplo, el proceso de cada minuto) producen una sola recarga. */
export const ESPERA_AGRUPAR_MS = 300;

/** Lo que el panel necesita de un cliente STOMP; así las pruebas usan uno falso. */
export interface ClienteStomp {
  activate(): void;
  deactivate(): Promise<void>;
  subscribe(destino: string, alRecibir: (mensaje: { body: string }) => void): unknown;
}

/** Crea el cliente STOMP. Las pruebas lo cambian para no abrir conexiones de verdad. */
export const FABRICA_STOMP = new InjectionToken<(config: StompConfig) => ClienteStomp>('FABRICA_STOMP', {
  providedIn: 'root',
  factory: () => (config) => new Client(config),
});

/**
 * Canal de tiempo real del panel (RNF-14).
 *
 * Mientras el panel está abierto, se conecta por WebSocket (STOMP) al backend con el mismo JWT de la
 * API y escucha los cambios de reservas, comprobantes y bloqueos. Las pantallas se suscriben a
 * `cambios` y vuelven a pedir sus datos a la API: el mensaje solo avisa que algo cambió, no trae los datos.
 * También escucha los avisos del administrador (`avisosNuevos`), que sí traen su contenido (RF-16).
 *
 * Si la conexión se cae, reintenta cada 3 segundos; al volver a conectar, avisa un cambio, porque
 * mientras estuvo desconectado pudo perderse alguno.
 */
@Injectable({ providedIn: 'root' })
export class TiempoReal {
  private readonly sesion = inject(Sesion);
  private readonly fabrica = inject(FABRICA_STOMP);
  private readonly senales = new Subject<void>();
  private readonly nuevos = new Subject<AvisoPanel>();
  private cliente: ClienteStomp | null = null;
  private yaConecto = false;

  /** `true` mientras la conexión está abierta; el marco lo muestra como «En vivo». */
  readonly conectado = signal(false);

  /** Cambió una reserva o un comprobante, o se recuperó la conexión. */
  readonly cambios: Observable<void> = this.senales.pipe(debounceTime(ESPERA_AGRUPAR_MS));

  /** Cada aviso nuevo del administrador, con su contenido, para mostrarlo flotando (RF-16). */
  readonly avisosNuevos: Observable<AvisoPanel> = this.nuevos.asObservable();

  /** Abre la conexión. Llamarlo otra vez con la conexión abierta no hace nada. */
  iniciar(): void {
    if (this.cliente) {
      return;
    }
    const cliente: ClienteStomp = this.fabrica({
      brokerURL: urlTiempoReal(),
      reconnectDelay: 3000,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      beforeConnect: (stomp) => {
        const token = this.sesion.token();
        if (!token) {
          // Sin sesión vigente el backend rechazaría la conexión: no se insiste.
          this.detener();
          return;
        }
        stomp.connectHeaders = { Authorization: `Bearer ${token}` };
      },
      onConnect: () => {
        this.conectado.set(true);
        cliente.subscribe(DESTINO_RESERVAS, () => this.senales.next());
        cliente.subscribe(DESTINO_DISPONIBILIDAD, () => this.senales.next());
        cliente.subscribe(DESTINO_AVISOS, (mensaje) => this.recibirAviso(mensaje.body));
        if (this.yaConecto) {
          this.senales.next();
        }
        this.yaConecto = true;
      },
      onWebSocketClose: () => this.conectado.set(false),
    });
    this.cliente = cliente;
    cliente.activate();
  }

  private recibirAviso(cuerpo: string): void {
    try {
      this.nuevos.next(JSON.parse(cuerpo) as AvisoPanel);
    } catch {
      // Un mensaje que no se entiende no debe cortar el canal: el aviso igual queda en la bandeja.
    }
  }

  /** Cierra la conexión, por ejemplo al cerrar sesión. */
  detener(): void {
    const cliente = this.cliente;
    this.cliente = null;
    this.yaConecto = false;
    this.conectado.set(false);
    void cliente?.deactivate();
  }
}

/** En producción el backend se sirve desde el mismo dominio del panel (RNF-12). */
function urlTiempoReal(): string {
  if (environment.tiempoRealUrl) {
    return environment.tiempoRealUrl;
  }
  const protocolo = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocolo}//${location.host}/ws`;
}
