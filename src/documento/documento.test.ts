// Gera os 3 ofícios pelo MESMO caminho do app (montarDados → preencher → docxParaPdfmake)
// e compara com o gabarito em exemplos/ (texto idêntico e 1 página).
import fs from 'node:fs';
import path from 'node:path';
import { DOMParser } from '@xmldom/xmldom';
import PizZip from 'pizzip';
// @ts-expect-error pdfmake 0.2 não publica tipos para o printer do Node
import PdfPrinter from 'pdfmake/src/printer';
import { describe, expect, it } from 'vitest';
import { entidadePelaFala, entidadesDoMunicipio } from '../dados/catalogo';
import { montarDados, valoresIniciais } from '../fluxo/dados';
import { iniciar, responder, responderRelato } from '../fluxo/motor';
import type { CatalogoEntidades, CatalogoModelos } from '../tipos';
import { docxParaPdfmake } from './docxParaPdf';
import { preencher, textoDoDocx } from './preencherDocx';

const RAIZ = path.resolve(__dirname, '../..');
const ler = (p: string) => fs.readFileSync(path.join(RAIZ, p));
const cat: CatalogoModelos = JSON.parse(ler('public/modelos/modelos.json').toString());
const ents: CatalogoEntidades = JSON.parse(ler('public/modelos/entidades.json').toString());
const entidade = ents.entidades.find((e) => e.id === 'coopacaf')!;
const caboFrio = ents.municipios.find((m) => m.id === 'cabo-frio');
const fonte = (n: string) => path.join(RAIZ, 'public/fonts', n);
const printer = new PdfPrinter({
  Arial: {
    normal: fonte('LiberationSans-Regular.ttf'), bold: fonte('LiberationSans-Bold.ttf'),
    italics: fonte('LiberationSans-Italic.ttf'), bolditalics: fonte('LiberationSans-BoldItalic.ttf'),
  },
});

function dadosDe(modeloId: string, assinante: { signatario_nome: string; signatario_cargo: string }, ajustar: (e: ReturnType<typeof iniciar>) => ReturnType<typeof iniciar>) {
  const modelo = cat.modelos.find((m) => m.id === modeloId)!;
  const estado = ajustar(iniciar(modelo, cat, { ...valoresIniciais(modelo, cat, entidade, '2026-12-02'), ...assinante }));
  return { modelo, dados: montarDados(modelo, entidade, caboFrio, ents.faseAtual, estado.valores) };
}

const casos = {
  oficio_petrobras_gt: dadosDe('petrobras_gt', { signatario_nome: '', signatario_cargo: 'Presidente' }, (e) => e),
  oficio_contadora_ago: dadosDe('contadora_ago', { signatario_nome: '', signatario_cargo: '' }, (e) =>
    responderRelato(e, 'paragrafos_extras', 'relato', {
      paragrafos: ['Ressalta-se que muitos cooperados têm dúvidas recorrentes sobre a prestação de contas anual, razão pela qual a presença da contabilidade nas assembleias é considerada essencial pela diretoria.'],
      resumo_simples: '', avisos: [], origem: 'ia',
    })),
  oficio_livre: dadosDe('livre', { signatario_nome: 'Ana dos Santos', signatario_cargo: 'Secretária' }, (e) => {
    let s = responder(e, 'destinatario', 'Secretaria Municipal de Agricultura, Pecuária e Pesca de Cabo Frio');
    s = responder(s, 'ac', 'Secretário(a) Municipal');
    return responderRelato(s, 'paragrafos', 'relato', {
      assunto: 'Solicitação de manutenção da rampa de embarque do Canal do Itajuru.',
      paragrafos: [
        'A Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio – COOPACAF, por meio de sua representação legal, vem, respeitosamente, solicitar a manutenção da rampa de embarque e desembarque utilizada pelos pescadores artesanais no Canal do Itajuru.',
        'A estrutura apresenta rachaduras e acúmulo de areia, o que dificulta a saída e a chegada das embarcações e expõe os pescadores a risco de acidentes, sobretudo nos horários de maré baixa.',
        'Diante do exposto, solicita-se a apreciação do presente pedido e a realização de vistoria técnica no local, com a adoção das providências cabíveis.',
      ],
      resumo_simples: '', avisos: [], origem: 'ia',
    });
  }),
};

function paginas(def: Record<string, unknown>): Promise<number> {
  return new Promise((resolve) => {
    const pdf = printer.createPdfKitDocument(def, { bufferPages: true });
    const n = pdf.bufferedPageRange().count;
    pdf.on('end', () => resolve(n));
    pdf.on('data', () => undefined);
    pdf.end();
  });
}

describe('documentos', () => {
  for (const [nome, { modelo, dados }] of Object.entries(casos)) {
    it(`${nome}: texto igual ao gabarito e 1 página`, async () => {
      const docx = preencher(ler(`public/modelos/${modelo.arquivo}`), dados, { titulo: String(dados.assunto), autor: 'COOPACAF' });
      const texto = textoDoDocx(docx);
      expect(texto).toEqual(textoDoDocx(ler(`exemplos/${nome}_preenchido.docx`)));
      expect(texto.join(' ')).not.toMatch(/[{}]|undefined|null|NaN/);

      const z = new PizZip(docx);
      const def = docxParaPdfmake(z.file('word/document.xml')!.asText(), z.file('word/styles.xml')!.asText(), new DOMParser() as unknown as globalThis.DOMParser);
      expect(await paginas(def)).toBe(1);
    });
  }

  it('falta de campo derruba a geração (nenhum ofício sai incompleto)', () => {
    const { modelo, dados } = casos.oficio_petrobras_gt;
    const semNome = { ...dados };
    delete semNome.signatario_nome;
    expect(() => preencher(ler(`public/modelos/${modelo.arquivo}`), semNome, { titulo: 't', autor: 'a' })).toThrow(/signatario_nome/);
  });

  it('número sai como XX e, sem nome nem cargo, a assinatura fica para preencher à mão', () => {
    const { modelo, dados } = casos.oficio_contadora_ago;
    const t = textoDoDocx(preencher(ler(`public/modelos/${modelo.arquivo}`), dados, { titulo: 't', autor: 'a' }));
    expect(t[0]).toBe('OFÍCIO Nº XX/2026');
    const i = t.findIndex((p) => /^_+$/.test(p));
    expect(t[i + 1]).toBe(''); // linha do nome em branco
    expect(t[i + 2]).toBe('Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio (COOPACAF)');
    expect(t.join(' ')).not.toContain('Miguel');
  });

  it('complemento falado entra antes do "Diante do exposto"', () => {
    const t = textoDoDocx(preencher(ler('public/modelos/oficio_contadora_ago.docx'), casos.oficio_contadora_ago.dados, { titulo: 't', autor: 'a' }));
    const i = t.findIndex((p) => p.startsWith('Ressalta-se'));
    expect(t[i + 1]).toMatch(/^Diante do exposto/);
  });
});

describe('qualquer cooperativa do PEA Pescarte', () => {
  const coopmab = ents.entidades.find((e) => e.id === 'coopmab')!;
  const buzios = ents.municipios.find((m) => m.id === 'armacao-dos-buzios');

  it('tem os 10 municípios', () => {
    expect(ents.municipios.map((m) => m.nome)).toEqual([
      'Arraial do Cabo', 'Armação dos Búzios', 'Cabo Frio', 'Campos dos Goytacazes', 'Carapebus',
      'Macaé', 'Quissamã', 'Rio das Ostras', 'São Francisco de Itabapoana', 'São João da Barra',
    ]);
  });

  it('tem as 14 cooperativas (12 do Painel PGTRs + 2 de São João da Barra), cada uma no seu município', () => {
    const porMunicipio = Object.fromEntries(
      ents.municipios.map((m) => [m.id, entidadesDoMunicipio(ents, m.id).map((e) => e.sigla).sort()]),
    );
    expect(porMunicipio).toEqual({
      'arraial-do-cabo': ['COOPAMASS', 'COOPEMAJUP', 'COOPEMAR'],
      'armacao-dos-buzios': ['COOPMAB'],
      'cabo-frio': ['COOPACAF'],
      'campos-dos-goytacazes': ['COOPACAMP', 'COOPESCA'],
      carapebus: ['COOPAACAR'],
      macae: ['COOPAMAC'],
      quissama: ['COOPEBBR', 'COOPESCA'],
      'rio-das-ostras': ['COOPEAPRO'],
      'sao-francisco-de-itabapoana': ['COOPEASFI'],
      'sao-joao-da-barra': ['COOPEARTE 5ºDistrito', 'COOPESPA-SJB'],
    });
  });

  it('reconhece a cooperativa falada, e pergunta de novo quando a fala serve para duas', () => {
    const arraial = entidadesDoMunicipio(ents, 'arraial-do-cabo');
    const campos = entidadesDoMunicipio(ents, 'campos-dos-goytacazes');
    expect(entidadePelaFala('é a jubarte da prainha', arraial)?.sigla).toBe('COOPEMAJUP');
    expect(entidadePelaFala('ressurgência', arraial)?.sigla).toBe('COOPEMAR');
    expect(entidadePelaFala('a de massambaba', arraial)?.sigla).toBe('COOPAMASS');
    expect(entidadePelaFala('co o pe mar', arraial)?.sigla).toBe('COOPEMAR');
    expect(entidadePelaFala('maricultores', arraial)).toBeNull(); // serve para duas
    expect(entidadePelaFala('a de campos', campos)).toBeNull(); // serve para duas
    expect(entidadePelaFala('a de aquicultura de campos', campos)?.sigla).toBe('COOPACAMP');
    expect(entidadePelaFala('a de campos e quissamã', campos)?.sigla).toBe('COOPESCA');
    expect(entidadePelaFala('coopacamp', campos)?.sigla).toBe('COOPACAMP');
    const sjb = entidadesDoMunicipio(ents, 'sao-joao-da-barra');
    expect(entidadePelaFala('coopespa', sjb)?.sigla).toBe('COOPESPA-SJB');
    expect(entidadePelaFala('é a coopearte', sjb)?.sigla).toBe('COOPEARTE 5ºDistrito');
    expect(entidadePelaFala('a do quinto distrito', sjb)?.sigla).toBe('COOPEARTE 5ºDistrito');
    expect(entidadePelaFala('pescadores e pescadoras', sjb)?.sigla).toBe('COOPESPA-SJB');
    expect(entidadePelaFala('a de são joão da barra', sjb)).toBeNull(); // serve para as duas
  });

  it('cooperativa só com sigla e sem CNPJ: cabeçalho com a sigla e sem linhas vazias', () => {
    const modelo = cat.modelos.find((m) => m.id === 'petrobras_gt')!;
    const estado = iniciar(modelo, cat, valoresIniciais(modelo, cat, coopmab, '2026-12-02'));
    const dados = montarDados(modelo, coopmab, buzios, ents.faseAtual, estado.valores);
    const t = textoDoDocx(preencher(ler(`public/modelos/${modelo.arquivo}`), dados, { titulo: 't', autor: 'a' }));
    expect(t[1]).toBe('\nCOOPMAB');
    expect(t.join(' ')).not.toMatch(/CNPJ|COOPACAF|Cabo Frio/);
    expect(t.find((p) => p.startsWith('A COOPMAB, por meio de sua representação legal'))).toBeTruthy();
    expect(t.join(' ')).toContain('no município de Armação dos Búzios/RJ');
    expect(t.join(' ')).toContain('Armação dos Búzios, 2 de dezembro de 2026');
  });

  it('ofício à contabilidade: sem contabilidade cadastrada, pergunta direto a empresa', () => {
    const modelo = cat.modelos.find((m) => m.id === 'contadora_ago')!;
    const estado = iniciar(modelo, cat, valoresIniciais(modelo, cat, coopmab, '2026-12-02'));
    expect(estado.fila.slice(0, 2)).toEqual(['confirma_destino>empresa', 'confirma_destino>pessoa']);
    const daCoopacaf = iniciar(modelo, cat, valoresIniciais(modelo, cat, entidade, '2026-12-02'));
    expect(daCoopacaf.fila[0]).toBe('confirma_destino');
    expect(daCoopacaf.valores.destinatario_empresa).toBe('PERES & FERNANDES SOLUÇÕES EMPRESARIAIS LTDA.');
  });

  it('a contabilidade da COOPACAF não vaza para o ofício à Petrobras', () => {
    const modelo = cat.modelos.find((m) => m.id === 'petrobras_gt')!;
    const v = valoresIniciais(modelo, cat, entidade, '2026-12-02');
    expect(v.ac).toBeUndefined();
  });
});

describe('São João da Barra: COOPEARTE 5ºDistrito e COOPESPA-SJB', () => {
  const sjb = ents.municipios.find((m) => m.id === 'sao-joao-da-barra')!;
  const pet = cat.modelos.find((m) => m.id === 'petrobras_gt')!;
  it.each([
    ['coopearte-5-distrito', 'COOPERATIVA DE PESCADORES ARTESANAIS DO 5º DISTRITO DE SÃO JOÃO DA BARRA (COOPEARTE 5ºDistrito)',
      'Cooperativa de Pescadores Artesanais do 5º Distrito de São João da Barra – COOPEARTE 5ºDistrito'],
    ['coopespa-sjb', 'COOPERATIVA DE PESCADORES E PESCADORAS ARTESANAIS DE SÃO JOÃO DA BARRA (COOPESPA-SJB)',
      'Cooperativa de Pescadores e Pescadoras Artesanais de São João da Barra – COOPESPA-SJB'],
  ])('%s: cabeçalho, abertura, assinatura e cidade', (id, cabecalho, abertura) => {
    const e = ents.entidades.find((x) => x.id === id)!;
    const v = { ...iniciar(pet, cat, valoresIniciais(pet, cat, e, '2026-12-02')).valores, signatario_cargo: 'Presidente' };
    const d = montarDados(pet, e, sjb, ents.faseAtual, v);
    const t = textoDoDocx(preencher(ler('public/modelos/oficio_petrobras_gt.docx'), d, { titulo: 't', autor: 'a' })).join('\n');
    expect(t).toContain(cabecalho);
    expect(t).toContain(`A ${abertura}, por meio`);
    expect(t).toContain('no município de São João da Barra/RJ');
    expect(t).toContain(`Presidente da ${e.nome} (${e.sigla})`);
    expect(t).toContain('São João da Barra, 2 de dezembro de 2026');
    expect(t).not.toMatch(/CNPJ|COOPACAF|Cabo Frio/);
  });
});

describe('Outro assunto: a pessoa escolhe o assunto falando', () => {
  const livre = cat.modelos.find((m) => m.id === 'livre')!;
  const coopacaf = ents.entidades.find((e) => e.id === 'coopacaf')!;

  it('cartões: dois exemplos prontos e o Outro assunto', () => {
    expect(cat.modelos.map((m) => [m.titulo, m.subtitulo])).toEqual([
      ['Petrobras – reuniões do GT', 'Exemplo pronto'],
      ['Contabilidade – Assembleias', 'Exemplo pronto'],
      ['Outro assunto', 'Você fala o assunto'],
    ]);
    expect(livre.perguntas[0].id).toBe('assunto');
  });

  it('entende a fala da tela "Qual ofício?"', async () => {
    const { escolhaPelaFala } = await import('../fluxo/escolha');
    const e = (f: string) => { const r = escolhaPelaFala(f, cat.modelos); return r && [r.modelo.id, r.assunto ?? null]; };
    expect(e('o da petrobras')).toEqual(['petrobras_gt', null]);
    expect(e('reuniões do GT')).toEqual(['petrobras_gt', null]);
    expect(e('contabilidade')).toEqual(['contadora_ago', null]);
    expect(e('outro assunto')).toEqual(['livre', null]);
    expect(e('outro')).toEqual(['livre', null]);
    expect(e('quero pedir gelo para a cooperativa')).toEqual(['livre', 'Solicitação de gelo para a cooperativa.']);
    expect(e('outro assunto, convidar a prefeitura para a feira')).toEqual(['livre', 'Convite à prefeitura para a feira.']);
    // reunião com outro órgão não é o exemplo da Petrobras
    expect(e('pedir reunião com a prefeitura')).toEqual(['livre', 'Solicitação de reunião com a prefeitura.']);
    // outro assunto com a Petrobras também é "Outro assunto"
    expect(e('pedir patrocínio da petrobras para a festa do pescador')).toEqual(['livre', 'Solicitação de patrocínio da Petrobras para a festa do pescador.']);
    expect(e('hã')).toBeNull();
  });

  it('assunto já falado: não pergunta de novo; sem assunto: pergunta primeiro', () => {
    const base = valoresIniciais(livre, cat, coopacaf, '2026-12-01');
    expect(iniciar(livre, cat, base).fila[0]).toBe('assunto');
    const com = iniciar(livre, cat, { ...base, assunto: 'Solicitação de gelo para a cooperativa.' });
    expect(com.fila[0]).toBe('destino');
    expect(com.fila).not.toContain('assunto');
  });

  it('a redação (IA ou local) não troca o assunto escolhido pela pessoa', async () => {
    const { redigirLocal } = await import('../redacao/redatorLocal');
    let e = iniciar(livre, cat, valoresIniciais(livre, cat, coopacaf, '2026-12-01'));
    e = responder(e, 'assunto', 'Convite à prefeitura para a feira do pescado.');
    e = responder(e, 'destinatario', 'Prefeitura Municipal de Cabo Frio');
    e = responder(e, 'ac', '');
    const ctx = { entidade_artigo: 'A', entidade_nome: coopacaf.nome, entidade_sigla: 'COOPACAF', municipio: 'Cabo Frio', modelo_titulo: 'Outro assunto', assunto: 'Convite à prefeitura para a feira do pescado.' };
    const r = redigirLocal('oficioCompleto', 'a feira vai ser no cais e a gente quer a prefeitura lá', ctx);
    expect(r.assunto).toBe('Convite à prefeitura para a feira do pescado.');
    expect(r.paragrafos[0]).toMatch(/vem, respeitosamente, expor o que segue:$/); // convite não é "solicitação"
    e = responderRelato(e, 'paragrafos', 'x', { ...r, assunto: 'Solicitação de outra coisa.' });
    expect(e.valores.assunto).toBe('Convite à prefeitura para a feira do pescado.');
    const dados = montarDados(livre, coopacaf, ents.municipios.find((m) => m.id === 'cabo-frio'), ents.faseAtual, e.valores);
    const t = textoDoDocx(preencher(ler('public/modelos/oficio_livre.docx'), dados, { titulo: 't', autor: 'a' })).join(' ');
    expect(t).toContain('Assunto: Convite à prefeitura para a feira do pescado.');
    expect(t).toContain('Prefeitura Municipal de Cabo Frio');
  });
});
