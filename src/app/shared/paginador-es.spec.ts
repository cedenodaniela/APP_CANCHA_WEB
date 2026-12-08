import { PaginadorEnEspanol } from './paginador-es';

describe('PaginadorEnEspanol', () => {
  it('dada la segunda página de 20, cuando muestra el rango, entonces lo dice en español', () => {
    expect(new PaginadorEnEspanol().getRangeLabel(1, 20, 45)).toBe('21 – 40 de 45');
    expect(new PaginadorEnEspanol().getRangeLabel(0, 20, 0)).toBe('0 de 0');
  });
});
