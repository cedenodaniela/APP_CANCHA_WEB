import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/** Qué se pregunta antes de una acción destructiva (app_cancha/AGENTS.md §6, panel web). */
export interface DatosConfirmacion {
  titulo: string;
  mensaje: string;
  confirmar: string;
  /** Texto del botón que cierra sin hacer nada; «Cancelar» si no se indica. */
  volver?: string;
  /** Pinta el botón de confirmar en rojo. */
  destructiva?: boolean;
}

/** Confirmación explícita: el panel nunca desactiva, elimina ni bloquea sin preguntar. */
@Component({
  selector: 'cw-dialogo-confirmacion',
  imports: [MatButtonModule, MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ datos.titulo }}</h2>
    <mat-dialog-content>
      <p>{{ datos.mensaje }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="false" data-prueba="cancelar-confirmacion">
        {{ datos.volver ?? 'Cancelar' }}
      </button>
      <button
        mat-flat-button
        type="button"
        [class.destructiva]="datos.destructiva"
        [mat-dialog-close]="true"
        data-prueba="aceptar-confirmacion"
      >
        {{ datos.confirmar }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    p {
      margin: 0;
      max-width: 52ch;
      color: var(--cw-texto);
    }
    .destructiva {
      --mat-button-filled-container-color: var(--cw-rojo);
    }
  `,
})
export class DialogoConfirmacion {
  protected readonly datos = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
}

/** Abre la confirmación y emite `true` solo si la persona confirmó. */
export function confirmar(dialogo: MatDialog, datos: DatosConfirmacion): Observable<boolean> {
  return dialogo
    .open(DialogoConfirmacion, { data: datos, autoFocus: 'dialog', width: '480px' })
    .afterClosed()
    .pipe(map((respuesta) => respuesta === true));
}
