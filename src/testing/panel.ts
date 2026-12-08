import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { interceptorJwt } from '../app/core/interceptor-jwt';

/** Lo que necesita cualquier pantalla del panel en una prueba: HTTP simulado y sin animaciones. */
export function proveedoresDePrueba(): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([interceptorJwt])),
    provideHttpClientTesting(),
    { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
  ];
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

export type { HttpTestingController };
