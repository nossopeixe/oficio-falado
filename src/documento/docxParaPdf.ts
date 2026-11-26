// src/documento/docxParaPdf.ts — porte TypeScript de referencia/docxParaPdf.mjs (manter os dois iguais).
// Conversor mínimo DOCX -> definição pdfmake, para os modelos de ofício deste projeto.
// Fonte única da verdade: o .docx JÁ PREENCHIDO pelo docxtemplater vira o PDF,
// então o PDF sempre acompanha o que estiver no modelo Word.
//
// Suporta exatamente o subconjunto usado nos modelos: parágrafos (w:p), runs (w:r),
// negrito, itálico, sublinhado, tamanho (w:sz), alinhamento (w:jc), espaçamento
// (w:spacing before/after/line), quebra de linha (w:br), tabulação (w:tab),
// keepNext (agrupa o bloco de assinatura para não quebrar de página),
// tamanho e margens da página (w:sectPr). Tabelas e imagens NÃO são suportadas:
// se um modelo novo precisar delas, amplie este arquivo e o teste de fidelidade.
//
// Uso no navegador:  const def = docxParaPdfmake(xmlDocumentoString, xmlStylesString, new DOMParser())
// Uso no Node (teste): passe um DOMParser do @xmldom/xmldom.

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const tw = (v: string | null) => Number(v) / 20; // twips -> pontos

function filhos(el: Element | null, nome: string): Element[] {
  const out: Element[] = [];
  if (!el) return out;
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && (n as Element).namespaceURI === W && (n as Element).localName === nome) out.push(n as Element);
  }
  return out;
}
const filho = (el: Element | null, nome: string): Element | null => (el ? filhos(el, nome)[0] || null : null);
const attr = (el: Element | null, nome: string): string | null =>
  el ? el.getAttributeNS(W, nome) || el.getAttribute('w:' + nome) : null;
const ligado = (el: Element | null) => !!el && !['0', 'false', 'off'].includes(String(attr(el, 'val') ?? 'true'));

interface Padroes { tamanho: number; depois: number; antes: number; linha: number }

function padroes(stylesXml: string | null, parser: DOMParser): Padroes {
  const d = { tamanho: 11, depois: 8, antes: 0, linha: 1.08 };
  if (!stylesXml) return d;
  const s = parser.parseFromString(stylesXml, 'application/xml');
  const dd = s.getElementsByTagNameNS(W, 'docDefaults')[0];
  if (!dd) return d;
  const sz = dd.getElementsByTagNameNS(W, 'sz')[0];
  if (sz) d.tamanho = Number(attr(sz, 'val')) / 2;
  const sp = dd.getElementsByTagNameNS(W, 'spacing')[0];
  if (sp) {
    if (attr(sp, 'after')) d.depois = tw(attr(sp, 'after'));
    if (attr(sp, 'before')) d.antes = tw(attr(sp, 'before'));
    if (attr(sp, 'line')) d.linha = Number(attr(sp, 'line')) / 240;
  }
  return d;
}

const ALINHA: Record<string, string> = { both: 'justify', center: 'center', right: 'right', left: 'left', start: 'left', end: 'right' };

// O pdfmake justifica distribuindo espaço entre TODOS os pedaços da linha, inclusive dentro de
// "Considera-se" (quebra após hífen) e entre "COOPACAF" (negrito) e a vírgula seguinte (outro run).
// No Word o espaço extra só entra nos espaços entre palavras. Para reproduzir isso, cada palavra
// (tudo até o próximo espaço, mesmo atravessando runs) vira nó(s) com noWrap, e pontuação colada
// a uma palavra de outro estilo é absorvida pelo estilo anterior (diferença invisível numa vírgula).
interface Estilo { bold: boolean; italics: boolean; decoration?: string; fontSize: number }
interface Trecho extends Estilo { text: string }
export interface NoTexto extends Partial<Estilo> { text: string; noWrap?: boolean }

const mesmoEstilo = (a: Estilo, b: Estilo) =>
  a.bold === b.bold && a.italics === b.italics && a.decoration === b.decoration && a.fontSize === b.fontSize;
const SO_PONTUACAO = /^[,.;:!?)\]»”"'’]+[ \t]*$/;

function palavras(trechos: Array<Trecho | { text: string; fontSize: number }>): NoTexto[] {
  const nos: NoTexto[] = [];
  let palavra: Array<{ text: string; estilo: Estilo }> = [];
  const estiloDe = (t: Trecho | { text: string; fontSize: number }): Estilo => {
    const { text: _t, ...estilo } = t as Trecho;
    void _t;
    return { bold: !!estilo.bold, italics: !!estilo.italics, decoration: estilo.decoration, fontSize: estilo.fontSize };
  };

  const fechar = () => {
    if (!palavra.length) return;
    const partes: Array<{ text: string; estilo: Estilo }> = [];
    for (const p of palavra) {
      const ant = partes[partes.length - 1];
      if (ant && (mesmoEstilo(ant.estilo, p.estilo) || SO_PONTUACAO.test(p.text))) ant.text += p.text;
      else partes.push({ ...p });
    }
    for (const p of partes) nos.push({ text: p.text, ...p.estilo, noWrap: true });
    palavra = [];
  };

  for (const t of trechos) {
    const estilo = estiloDe(t);
    for (const linha of t.text.split(/(\n)/)) {
      if (linha === '') continue;
      if (linha === '\n') { fechar(); nos.push({ text: '\n', ...estilo }); continue; }
      for (const pedaco of linha.split(/([ \t]+)/)) {
        if (pedaco === '') continue;
        if (/^[ \t]+$/.test(pedaco)) {
          if (palavra.length) palavra[palavra.length - 1].text += pedaco; else palavra.push({ text: pedaco, estilo });
          fechar();
        } else {
          palavra.push({ text: pedaco, estilo });
        }
      }
    }
  }
  fechar();
  return nos;
}

function paragrafo(p: Element, pad: Padroes) {
  const pPr = filho(p, 'pPr');
  const jc = attr(filho(pPr, 'jc'), 'val') || 'left';
  const sp = filho(pPr, 'spacing');
  const marcaSz = filho(filho(pPr, 'rPr'), 'sz');
  const tamanhoMarca = marcaSz ? Number(attr(marcaSz, 'val')) / 2 : pad.tamanho;

  const antes = sp && attr(sp, 'before') ? tw(attr(sp, 'before')) : pad.antes;
  const depois = sp && attr(sp, 'after') ? tw(attr(sp, 'after')) : pad.depois;
  const linha = sp && attr(sp, 'line') ? Number(attr(sp, 'line')) / 240 : pad.linha;

  const trechos: Array<Trecho | { text: string; fontSize: number }> = [];
  for (const r of filhos(p, 'r')) {
    const rPr = filho(r, 'rPr');
    const sz = filho(rPr, 'sz');
    const estilo: Estilo = {
      bold: ligado(filho(rPr, 'b')),
      italics: ligado(filho(rPr, 'i')),
      decoration: filho(rPr, 'u') && attr(filho(rPr, 'u'), 'val') !== 'none' ? 'underline' : undefined,
      fontSize: sz ? Number(attr(sz, 'val')) / 2 : pad.tamanho,
    };
    for (let n = r.firstChild; n; n = n.nextSibling) {
      if (n.nodeType !== 1) continue;
      const el = n as Element;
      if (el.localName === 't') trechos.push({ text: el.textContent ?? '', ...estilo });
      else if (el.localName === 'br') trechos.push({ text: '\n', ...estilo });
      else if (el.localName === 'tab') trechos.push({ text: '    ', ...estilo });
    }
  }
  // Parágrafo vazio ainda ocupa uma linha, como no Word.
  if (!trechos.length || trechos.every((t) => t.text === '')) trechos.push({ text: ' ', fontSize: tamanhoMarca });
  // Linha que só tem "\n" inicial: o pdfmake ignora; usa espaço não separável para manter a altura.
  if (trechos[0].text === '\n') trechos.unshift({ text: ' ', fontSize: trechos[0].fontSize });

  return {
    no: {
      text: palavras(trechos),
      alignment: ALINHA[jc] || 'left',
      lineHeight: linha,
      margin: [0, antes, 0, depois],
    },
    manterComProximo: !!filho(pPr, 'keepNext'),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DefinicaoPdf = Record<string, any>;

export function docxParaPdfmake(documentXml: string, stylesXml: string | null, parser: DOMParser, fonte = 'Arial'): DefinicaoPdf {
  const doc = parser.parseFromString(documentXml, 'application/xml');
  const pad = padroes(stylesXml, parser);
  const body = doc.getElementsByTagNameNS(W, 'body')[0];

  const conteudo: unknown[] = [];
  let grupo: unknown[] | null = null; // parágrafos com keepNext + o seguinte => bloco inquebrável
  for (const p of filhos(body, 'p')) {
    const { no, manterComProximo } = paragrafo(p, pad);
    if (grupo) grupo.push(no);
    else if (manterComProximo) grupo = [no]; else conteudo.push(no);
    if (grupo && !manterComProximo) { conteudo.push({ stack: grupo, unbreakable: true }); grupo = null; }
  }
  if (grupo) conteudo.push({ stack: grupo, unbreakable: true });

  const sect = filho(body, 'sectPr');
  const pg = filho(sect, 'pgSz');
  const mg = filho(sect, 'pgMar');
  return {
    pageSize: pg ? { width: tw(attr(pg, 'w')), height: tw(attr(pg, 'h')) } : 'A4',
    pageMargins: mg ? [tw(attr(mg, 'left')), tw(attr(mg, 'top')), tw(attr(mg, 'right')), tw(attr(mg, 'bottom'))] : [85, 71, 85, 71],
    defaultStyle: { font: fonte, fontSize: pad.tamanho },
    content: conteudo,
  };
}
