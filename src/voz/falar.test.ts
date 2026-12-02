import { expect, it } from 'vitest';
import { paraFala } from './falar';
it('paraFala', () => {
  expect(paraFala('Ofício nº 14/2026 guardado no celular')).toBe('Ofício número 14 de 2026 guardado no celular');
  expect(paraFala('OFÍCIO Nº 12/2026')).toBe('Ofício número 12 de 2026'); // maiúsculas lidas como palavra
  expect(paraFala('COOPMAB e PERES & FERNANDES')).toBe('Coopmab e Peres e Fernandes');
  expect(paraFala('COOPEARTE 5ºDistrito')).toBe('Coopearte quinto Distrito');
  expect(paraFala('do 5º Distrito, 1º de dezembro')).toBe('do quinto Distrito, primeiro de dezembro');
  expect(paraFala('A/C: Gizelle')).toBe('aos cuidados de Gizelle');
  expect(paraFala('Prezados(as) Senhores(as), 4ª Fase do PEA Pescarte – COOPACAF')).toBe('Prezados Senhores, quarta Fase do Pêa Pescarte, Coopacáfi');
});

import { frases } from './falar';
it('junta frases curtas (menos pausas) e respeita linhas', () => {
  expect(frases('Oi! Tudo bem? Vamos lá.')).toEqual(['Oi! Tudo bem? Vamos lá.']);
  expect(frases('Primeira linha.\nSegunda linha.')).toEqual(['Primeira linha.', 'Segunda linha.']);
  const longa = 'Frase com bastante coisa para dizer aqui. '.repeat(8).trim();
  expect(frases(longa).every((f) => f.length <= 220)).toBe(true);
  expect(frases(longa).length).toBeGreaterThan(1);
});
