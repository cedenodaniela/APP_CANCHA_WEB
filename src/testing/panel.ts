import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { StompConfig } from '@stomp/stompjs';
import { interceptorJwt } from '../app/core/interceptor-jwt';
import { Sesion } from '../app/core/sesion';
import { ClienteStomp, DESTINO_RESERVAS, ESPERA_AGRUPAR_MS, FABRICA_STOMP, TiempoReal } from '../app/core/tiempo-real';

/** Lo que necesita cualquier pantalla del panel en una prueba: HTTP simulado y sin animaciones. */
export function proveedoresDePrueba(): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([interceptorJwt])),
    provideHttpClientTesting(),
    { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
    // Ninguna prueba abre un WebSocket de verdad (RNF-14).
    { provide: FABRICA_STOMP, useValue: (config: StompConfig) => new ClienteStompFalso(config) },
  ];
}

/** Cliente STOMP de mentira: la prueba decide cuándo conecta, cae o llega un mensaje. */
export class ClienteStompFalso implements ClienteStomp {
  /** El último creado, para que la prueba lo maneje. */
  static ultimo: ClienteStompFalso | null = null;

  activo = false;
  readonly suscripciones = new Map<string, (mensaje: { body: string }) => void>();
  connectHeaders: Record<string, string> = {};

  constructor(readonly config: StompConfig) {
    ClienteStompFalso.ultimo = this;
  }

  activate(): void {
    this.activo = true;
  }

  deactivate(): Promise<void> {
    this.activo = false;
    return Promise.resolve();
  }

  subscribe(destino: string, alRecibir: (mensaje: { body: string }) => void): unknown {
    this.suscripciones.set(destino, alRecibir);
    return {};
  }

  /** Simula que el servidor aceptó la conexión, como hace `Client` después de `beforeConnect`. */
  async conectar(): Promise<void> {
    await this.config.beforeConnect?.(this as never);
    if (this.activo) {
      this.config.onConnect?.({} as never);
    }
  }

  /** Simula que se cayó la conexión. */
  caer(): void {
    this.suscripciones.clear();
    this.config.onWebSocketClose?.({} as never);
  }

  /** Simula un mensaje del servidor en ese destino. */
  recibir(destino: string, cuerpo: unknown = {}): void {
    this.suscripciones.get(destino)?.({ body: JSON.stringify(cuerpo) });
  }
}

/** Responde una solicitud con el cuerpo de error uniforme del backend `{codigo, mensaje}`. */
export function responderError(solicitud: TestRequest, estado: number, codigo: string, mensaje: string): void {
  solicitud.flush({ codigo, mensaje }, { status: estado, statusText: 'Error' });
}

/** Busca un elemento por `data-prueba` en todo el documento: los diálogos viven fuera del componente. */
export function elemento<T extends HTMLElement = HTMLElement>(nombre: string): T | null {
  return document.querySelector<T>(`[data-prueba="${nombre}"]`);
}

/** Pulsa un elemento por `data-prueba` y espera a que la pantalla se estabilice. */
export async function pulsar(fixture: ComponentFixture<unknown>, nombre: string): Promise<void> {
  const objetivo = elemento(nombre);
  if (!objetivo) {
    throw new Error(`No existe [data-prueba="${nombre}"]`);
  }
  objetivo.click();
  await estabilizar(fixture);
}

/** Escribe en un campo por `data-prueba`. */
export async function escribir(fixture: ComponentFixture<unknown>, nombre: string, valor: string): Promise<void> {
  const campo = elemento<HTMLInputElement>(nombre);
  if (!campo) {
    throw new Error(`No existe [data-prueba="${nombre}"]`);
  }
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  await estabilizar(fixture);
}

export async function estabilizar(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

/** Texto visible de todo el documento, diálogos incluidos. */
export function textoDelDocumento(): string {
  return document.body.textContent ?? '';
}

/**
 * Simula que el backend avisó un cambio de reserva por el tiempo real (RNF-14) y espera a que el
 * aviso salga agrupado hacia las pantallas.
 */
export async function avisarCambioDeReserva(fixture: ComponentFixture<unknown>): Promise<void> {
  const sesion = TestBed.inject(Sesion);
  if (!sesion.token()) {
    sesion.guardar({
      token: 'jwt',
      expiraEn: new Date(Date.now() + 60_000).toISOString(),
      usuario: { id: 1, nombre: 'Daniela', rol: 'ADMINISTRADOR' },
    });
  }
  const tiempoReal = TestBed.inject(TiempoReal);
  tiempoReal.iniciar();
  const cliente = ClienteStompFalso.ultimo;
  if (!cliente) {
    throw new Error('No se creó el cliente STOMP');
  }
  if (!tiempoReal.conectado()) {
    await cliente.conectar();
  }
  cliente.recibir(DESTINO_RESERVAS);
  await new Promise((listo) => setTimeout(listo, ESPERA_AGRUPAR_MS + 20));
  await estabilizar(fixture);
}

export type { HttpTestingController };
