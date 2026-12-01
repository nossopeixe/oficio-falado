import { describe, expect, it } from 'vitest';
import {
  cargo, corrigirVocabulario, data, dataExtenso, eVazio, extensoFeminino, limparFala, nomeProprio, normalizar,
  numero, orgao, primeiraFrase, razaoSocial, simNao,
} from '.';

describe('simNao', () => {
  it.each([
    ['sim', true], ['Sim.', true], ['isso', true], ['isso mesmo', true], ['tá certo', true], ['certo', true],
    ['pode ser', true], ['é', true], ['é sim', true], ['uhum', true], ['positivo', true], ['correto', true],
    ['tá bom', true], ['está ótimo', true], ['beleza', true],
    ['não', false], ['Não, tá errado', false], ['errado', false], ['negativo', false], ['nada disso', false],
    ['muda', false], ['quero mudar', false], ['isso não', false],
    ['não sei', null], ['banana', null], ['', null], ['como assim', null],
  ])('%s → %s', (fala, esperado) => expect(simNao(fala)).toBe(esperado));
});

describe('numero', () => {
  it.each([
    ['quatorze', 14], ['catorze', 14], ['vinte e um', 21], ['número 15', 15], ['o quinze', 15], ['15', 15],
    ['cento e dois', 102], ['dois mil e vinte e seis', 2026], ['mil', 1000], ['três', 3], ['duas', 2],
    ['ofício treze', 13], ['nada', null],
  ])('%s → %s', (fala, esperado) => expect(numero(fala)).toBe(esperado));

  it('extensoFeminino', () => {
    expect([2, 3, 4, 5, 6].map(extensoFeminino)).toEqual(['duas', 'três', 'quatro', 'cinco', 'seis']);
    expect(() => extensoFeminino(11)).toThrow();
  });
});

describe('data', () => {
  const agora = new Date(2026, 10, 26, 10, 0); // 26/11/2026
  it.each([
    ['hoje', '2026-11-26'],
    ['amanhã', '2026-11-27'],
    ['depois de amanhã', '2026-11-28'],
    ['dois de dezembro', '2026-12-02'],
    ['dia 2 de dezembro de 2026', '2026-12-02'],
    ['02/12/2026', '2026-12-02'],
    ['2/12', '2026-12-02'],
    ['primeiro de março', '2027-03-01'], // já passou há mais de 2 meses → próximo ano
    ['quinze de outubro', '2026-10-15'], // passou há menos de 2 meses → mesmo ano
    ['vinte e cinco de dezembro de dois mil e vinte e seis', '2026-12-25'],
    ['trinta e um de fevereiro', null],
    ['semana que vem', null],
  ])('%s → %s', (fala, esperado) => expect(data(fala, agora)).toBe(esperado));

  it('dataExtenso', () => {
    expect(dataExtenso('2026-12-02')).toBe('2 de dezembro de 2026');
    expect(dataExtenso('2027-03-01')).toBe('1º de março de 2027');
    expect(dataExtenso('2026-11-26')).toBe('26 de novembro de 2026');
  });
});

describe('nomes', () => {
  it('nomeProprio', () => {
    expect(nomeProprio('gizelle maria peres siqueira fernandes')).toBe('Gizelle Maria Peres Siqueira Fernandes');
    expect(nomeProprio('MIGUEL ROBERTO DA SILVA')).toBe('Miguel Roberto da Silva');
    expect(nomeProprio('ana dos santos e souza.')).toBe('Ana dos Santos e Souza');
    expect(nomeProprio('{maria}')).toBe('Maria');
  });
  it('razaoSocial', () => {
    expect(razaoSocial('peres e comercial fernandes soluções empresariais limitada')).toBe('PERES & FERNANDES SOLUÇÕES EMPRESARIAIS LTDA.');
    expect(razaoSocial('contabil mar azul ltda')).toBe('CONTABIL MAR AZUL LTDA.');
  });
  it('orgao', () => {
    expect(orgao('secretaria municipal de pesca de cabo frio')).toBe('Secretaria Municipal de Pesca de Cabo Frio');
    expect(orgao('o ibama')).toBe('IBAMA');
    expect(orgao('prefeitura de arraial do cabo')).toBe('Prefeitura de Arraial do Cabo');
    expect(orgao('secretaria de pesca')).toBe('Secretaria de Pesca'); // não inventa "Municipal"
  });
  it('cargo', () => {
    expect(cargo('presidente')).toBe('Presidente');
    expect(cargo('vice presidente')).toBe('Vice-Presidente');
    expect(cargo('a secretária')).toBe('Secretária');
    expect(cargo('tesoureiro')).toBe('Tesoureiro');
    expect(cargo('conselheiro fiscal')).toBe('Conselheiro Fiscal');
  });
});

describe('vocabulário e limpeza', () => {
  it('corrige erros típicos de transcrição', () => {
    expect(corrigirVocabulario('o pes carte e a copa caf')).toBe('o Pescarte e a COOPACAF');
    expect(corrigirVocabulario('a petro brás')).toBe('a Petrobras');
    expect(corrigirVocabulario('canal do ita juru em cabo frio')).toBe('canal do Itajuru em Cabo Frio');
  });
  it('limparFala', () => {
    expect(limparFala('então né a gente quer pedir pra prefeitura arrumar a rampa aí os barco não consegue sair'))
      .toBe('A gente quer pedir para prefeitura arrumar a rampa os barco não consegue sair.');
    expect(limparFala('tipo assim o o pessoal tá precisando. hã muito')).toBe('O pessoal está precisando. Muito.');
    expect(limparFala('')).toBe('');
  });
  it('primeiraFrase', () => {
    expect(primeiraFrase('Pedir manutenção da rampa. O resto não.', 12)).toBe('Pedir manutenção da rampa');
  });
  it('eVazio', () => {
    expect(['não', 'não sei', 'não tem', 'Ninguém', 'nada'].every(eVazio)).toBe(true);
    expect(eVazio('Gizelle')).toBe(false);
  });
  it('normalizar', () => {
    expect(normalizar('numero', 'catorze')).toBe('14');
    expect(normalizar('numero', 'zero')).toBeNull();
    expect(normalizar(undefined, '  texto {x} ')).toBe('texto x');
    expect(normalizar('data', 'banana')).toBeNull();
  });
});

describe('cnpj', async () => {
  const { cnpjValido, mascararCnpj } = await import('./cnpj');
  it('valida o CNPJ da COOPACAF e recusa inválidos', () => {
    expect(cnpjValido('47.664.322/0001-07')).toBe(true);
    expect(cnpjValido('47.664.322/0001-08')).toBe(false);
    expect(cnpjValido('11.111.111/1111-11')).toBe(false);
  });
  it('máscara', () => expect(mascararCnpj('47664322000107')).toBe('47.664.322/0001-07'));
});

describe('cooperativa falada', async () => {
  const { sigla, tipoDaEntidade, orgao } = await import('.');
  it('sigla', () => {
    expect(sigla('coop mab')).toBe('COOPMAB');
    expect(sigla('c o o p e s c a.')).toBe('COOPESCA');
  });
  it('tipo, artigo e preposição', () => {
    expect(tipoDaEntidade('Colônia de Pescadores Z-4')).toEqual({ tipo: 'Colônia', artigo: 'A', prep: 'da' });
    expect(tipoDaEntidade('Sindicato dos Pescadores de Macaé')).toEqual({ tipo: 'Sindicato', artigo: 'O', prep: 'do' });
    expect(tipoDaEntidade('qualquer')).toEqual({ tipo: 'Cooperativa', artigo: 'A', prep: 'da' });
  });
  it('nome da cooperativa', () => {
    expect(orgao('cooperativa dos pescadores de macaé')).toBe('Cooperativa dos Pescadores de Macaé');
  });
});
