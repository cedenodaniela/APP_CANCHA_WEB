import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

/**
 * Textos del paginador de Angular Material en español: la interfaz del panel no mezcla idiomas.
 * Se provee en cada componente con paginador, no en `app.config`, para no agrandar la carga inicial.
 */
@Injectable()
export class PaginadorEnEspanol extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Por página';
  override nextPageLabel = 'Página siguiente';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primera página';
  override lastPageLabel = 'Última página';

  override getRangeLabel = (pagina: number, tamano: number, total: number): string => {
    if (total === 0 || tamano === 0) {
      return `0 de ${total}`;
    }
    const desde = pagina * tamano;
    const hasta = Math.min(desde + tamano, total);
    return `${desde + 1} – ${hasta} de ${total}`;
  };
}
