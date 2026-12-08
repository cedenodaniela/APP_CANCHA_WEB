import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { BandejaComprobantes } from './bandeja-comprobantes';
import { HistorialComprobantes } from './historial-comprobantes';

/**
 * Pantalla 14 · Verificación de comprobantes (RF-20, CU-22): la bandeja «Por revisar» y el
 * historial, como en la app Android, pero con el comprobante ampliado junto a la reserva.
 */
@Component({
  selector: 'cw-comprobantes-pagina',
  imports: [MatTabsModule, BandejaComprobantes, HistorialComprobantes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="encabezado">
      <h1>Comprobantes</h1>
      <p>Transferencias que los clientes subieron para pagar sus reservas.</p>
    </header>

    <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false" mat-align-tabs="start">
      <mat-tab [label]="pendientes() === null ? 'Por revisar' : 'Por revisar (' + pendientes() + ')'">
        <ng-template matTabContent>
          <cw-bandeja-comprobantes (cantidad)="pendientes.set($event)" />
        </ng-template>
      </mat-tab>
      <mat-tab label="Historial">
        <ng-template matTabContent><cw-historial-comprobantes /></ng-template>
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
  `,
})
export class ComprobantesPagina {
  protected readonly pendientes = signal<number | null>(null);
}
