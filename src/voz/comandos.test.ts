import { describe, expect, it } from 'vitest';
import { juntarResultados, semComandoFim, temComandoFim } from './comandos';

describe('comando para terminar a fala', () => {
  it.each([
    ['secretaria de pesca de cabo frio, terminei', true],
    ['a rampa está rachada. Finalizei.', true],
    ['pronto, terminei', true],
    ['é só isso', true],
    ['acabei', true],
    ['pode finalizar', true],
    ['Terminei', true],
    ['o peixe acabou', false],
    ['eu terminei a reforma do barco ontem', false],
    ['até o fim do defeso', false],
    ['', false],
  ])('%s → %s', (t, esperado) => expect(temComandoFim(t)).toBe(esperado));

  it('tira o comando e mantém o resto', () => {
    expect(semComandoFim('secretaria de pesca de cabo frio, terminei')).toBe('secretaria de pesca de cabo frio');
    expect(semComandoFim('A rampa está rachada. Finalizei.')).toBe('A rampa está rachada.');
    expect(semComandoFim('São João da Barra, pronto, terminei.')).toBe('São João da Barra');
    expect(semComandoFim('Terminei')).toBe('');
    expect(semComandoFim('o peixe acabou')).toBe('o peixe acabou');
  });
});

describe('juntar resultados do reconhecimento', () => {
  it('normal: concatena', () => expect(juntarResultados(['quero pedir', 'a rampa'])).toBe('quero pedir a rampa'));
  it('Android acumulado: fica o mais completo', () =>
    expect(juntarResultados(['quero', 'quero pedir', 'quero pedir a rampa'])).toBe('quero pedir a rampa'));
  it('repetido: não duplica', () => expect(juntarResultados(['a rampa', 'a rampa'])).toBe('a rampa'));
  it('ignora vazios', () => expect(juntarResultados(['', ' oi ', ''])).toBe('oi'));
});
