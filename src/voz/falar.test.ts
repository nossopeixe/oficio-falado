import { expect, it } from 'vitest';
import { paraFala } from './falar';
it('paraFala', () => {
  expect(paraFala('Ofício nº 14/2026 guardado no celular')).toBe('Ofício número 14 de 2026 guardado no celular');
  expect(paraFala('OFÍCIO Nº 12/2026')).toBe('OFÍCIO número 12 de 2026');
  expect(paraFala('A/C: Gizelle')).toBe('aos cuidados de Gizelle');
  expect(paraFala('Prezados(as) Senhores(as), 4ª Fase do PEA Pescarte – COOPACAF')).toBe('Prezados Senhores, quarta Fase do Pêa Pescarte, Coopacáfi');
});
