import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { SeccionBloqueos } from './seccion-bloqueos';
import { SeccionCanchas } from './seccion-canchas';
import { SeccionHorario } from './seccion-horario';
import { SeccionTarifas } from './seccion-tarifas';

/**
 * Pantalla 15 · Canchas, tarifas y bloqueos (RF-21, CU-23).
 *
 * Cuatro pestañas con las mismas reglas de RF-04 y RF-05 que la app Android. Cada pestaña
 * carga sus datos al abrirse, así que lo que se ve está al día con lo hecho desde el celular.
 */
@Component({
  selector: 'cw-canchas-pagina',
  imports: [MatTabsModule, SeccionBloqueos, SeccionCanchas, SeccionHorario, SeccionTarifas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="encabezado">
      <h1>Canchas y tarifas</h1>
      <p>Canchas del complejo, horario de atención, tarifas por franja y bloqueos de horario.</p>
    </header>

    <mat-tab-group class="pestanas" animationDuration="0ms" mat-stretch-tabs="false" mat-align-tabs="start">
      <mat-tab label="Canchas">
        <ng-template matTabContent><cw-seccion-canchas /></ng-template>
      </mat-tab>
      <mat-tab label="Horario">
        <ng-template matTabContent><cw-seccion-horario /></ng-template>
      </mat-tab>
      <mat-tab label="Tarifas">
        <ng-template matTabContent><cw-seccion-tarifas /></ng-template>
      </mat-tab>
      <mat-tab label="Bloqueos">
        <ng-template matTabContent><cw-seccion-bloqueos /></ng-template>
      </mat-tab>
    </mat-tab-group>
  `,
  styles: `
    .encabezado {
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 4px;
      font: var(--mat-sys-headline-medium);
      font-weight: 700;
    }
    p {
      margin: 0;
      color: var(--cw-texto-suave);
    }
    .pestanas {
      --mat-tab-divider-color: var(--cw-borde);
    }
  `,
})
export class CanchasPagina {}
