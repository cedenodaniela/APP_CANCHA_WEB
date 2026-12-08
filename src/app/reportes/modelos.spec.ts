import { mesLegible, moverPeriodo, periodoDe } from './modelos';

/** RF-17 / RF-23 · Filtro por semana o por mes. */
describe('Periodo del reporte', () => {
  const HOY = '2026-12-08'; // martes

  it('dada una fecha de la semana actual, entonces la semana va del lunes hasta hoy', () => {
    expect(periodoDe('semana', HOY, HOY)).toEqual({ tipo: 'semana', desde: '2026-12-07', hasta: HOY, esActual: true });
  });

  it('dado un domingo de una semana pasada, entonces la semana va de lunes a domingo completa', () => {
    expect(periodoDe('semana', '2026-11-29', HOY)).toEqual({
      tipo: 'semana',
      desde: '2026-11-23',
      hasta: '2026-11-29',
      esActual: false,
    });
  });

  it('dado el mes actual, entonces va del día 1 hasta hoy', () => {
    expect(periodoDe('mes', HOY, HOY)).toEqual({ tipo: 'mes', desde: '2026-12-01', hasta: HOY, esActual: true });
  });

  it('dado un mes pasado, entonces va del 1 al último día, también en febrero y en años bisiestos', () => {
    expect(periodoDe('mes', '2026-11-15', HOY).hasta).toBe('2026-11-30');
    expect(periodoDe('mes', '2026-02-10', HOY).hasta).toBe('2026-02-28');
    expect(periodoDe('mes', '2028-02-10', '2028-12-01').hasta).toBe('2028-02-29');
  });

  it('dada la semana actual, cuando retrocede, entonces pasa a la semana anterior completa', () => {
    const anterior = moverPeriodo(periodoDe('semana', HOY, HOY), -1, HOY);
    expect([anterior.desde, anterior.hasta, anterior.esActual]).toEqual(['2026-11-30', '2026-12-06', false]);
    const actual = moverPeriodo(anterior, 1, HOY);
    expect([actual.desde, actual.hasta, actual.esActual]).toEqual(['2026-12-07', HOY, true]);
  });

  it('dado enero, cuando retrocede un mes, entonces pasa a diciembre del año anterior', () => {
    const diciembre = moverPeriodo(periodoDe('mes', '2026-01-20', HOY), -1, HOY);
    expect([diciembre.desde, diciembre.hasta]).toEqual(['2025-12-01', '2025-12-31']);
  });

  it('dado un 31, cuando avanza un mes, entonces no se salta el mes siguiente', () => {
    const marzo = periodoDe('mes', '2026-03-31', HOY);
    expect(moverPeriodo(marzo, 1, HOY).desde).toBe('2026-04-01');
  });

  it('dado un mes, entonces lo nombra en español', () => {
    expect(mesLegible('2026-12-01')).toBe('diciembre de 2026');
  });
});
