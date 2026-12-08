import { fechaLegible, hoyEnElComplejo } from './zona-horaria';

/** RNF-10 · Las fechas del panel son las del complejo, no las del navegador. */
describe('zona horaria del complejo', () => {
  it('dadas las 03:00 UTC, cuando pide hoy, entonces en Guayaquil todavía es el día anterior', () => {
    expect(hoyEnElComplejo(new Date('2026-12-09T03:00:00Z'))).toBe('2026-12-08');
  });

  it('dada una fecha del backend, cuando se muestra, entonces conserva el mismo día', () => {
    expect(fechaLegible('2026-12-08')).toContain('8');
    expect(fechaLegible('2026-12-08')).toContain('dic');
  });
});
