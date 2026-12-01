// Gera os 3 ofícios pelo MESMO caminho do app (montarDados → preencher → docxParaPdfmake)
// e compara com o gabarito em exemplos/ (texto idêntico e 1 página).
import fs from 'node:fs';
import path from 'node:path';
import { DOMParser } from '@xmldom/xmldom';
import PizZip from 'pizzip';
// @ts-expect-error pdfmake 0.2 não publica tipos para o printer do Node
import PdfPrinter from 'pdfmake/src/printer';
import { describe, expect, it } from 'vitest';
import { montarDados } from '../fluxo/dados';
import { iniciar, responder, responderRelato } from '../fluxo/motor';
import type { CatalogoEntidades, CatalogoModelos } from '../tipos';
import { docxParaPdfmake } from './docxParaPdf';
import { preencher, textoDoDocx } from './preencherDocx';

const RAIZ = path.resolve(__dirname, '../..');
const ler = (p: string) => fs.readFileSync(path.join(RAIZ, p));
const cat: CatalogoModelos = JSON.parse(ler('public/modelos/modelos.json').toString());
const ents: CatalogoEntidades = JSON.parse(ler('public/modelos/entidades.json').toString());
const entidade = ents.entidades[0];
const fonte = (n: string) => path.join(RAIZ, 'public/fonts', n);
const printer = new PdfPrinter({
  Arial: {
    normal: fonte('LiberationSans-Regular.ttf'), bold: fonte('LiberationSans-Bold.ttf'),
    italics: fonte('LiberationSans-Italic.ttf'), bolditalics: fonte('LiberationSans-BoldItalic.ttf'),
  },
});

const comuns = { numero: 'XX', ano: '2026', data_iso: '2026-12-02', signatario_nome: '', signatario_cargo: '' };

function dadosDe(modeloId: string, assinante: { signatario_nome: string; signatario_cargo: string }, ajustar: (e: ReturnType<typeof iniciar>) => ReturnType<typeof iniciar>) {
  const modelo = cat.modelos.find((m) => m.id === modeloId)!;
  const estado = ajustar(iniciar(modelo, cat, { ...comuns, ...assinante }));
  return { modelo, dados: montarDados(modelo, entidade, ents.faseAtual, estado.valores) };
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
