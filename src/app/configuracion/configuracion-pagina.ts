import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { SeccionAdministradores } from './seccion-administradores';
import { SeccionComplejo } from './seccion-complejo';

/**
 * Pantalla 16 · Configuración y usuarios (RF-22, CU-24).
 *
 * «Complejo» edita lo mismo que Ajustes en la app Android (RF-03) y «Administradores» gestiona
 * las cuentas que entran al panel. Cada pestaña carga sus datos al abrirse.
 */
@Component({
  selector: 'cw-configuracion-pagina',
  imports: [MatTabsModule, SeccionAdministradores, SeccionComplejo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="encabezado">
      <h1>Configuración</h1>
      <p>Datos del complejo, políticas de reserva y cuentas de administrador.</p>
    </header>

    <mat-tab-group class="pestanas" animationDuration="0ms" mat-stretch-tabs="false" mat-align-tabs="start">
      <mat-tab label="Complejo">
        <ng-template matTabContent><cw-seccion-complejo /></ng-template>
      </mat-tab>
      <mat-tab label="Administradores">
        <ng-template matTabContent><cw-seccion-administradores /></ng-template>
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
export class ConfiguracionPagina {}
