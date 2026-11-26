// Validação da resposta da IA e guarda contra invenção de números (PROMPT_MESTRE, seção 9.1).
import type { Contexto, Modo } from './prompts';

export interface Redacao {
  assunto?: string;
  paragrafos: string[];
  resumo_simples: string;
  avisos: string[];
}

/** Aceita objeto pronto ou texto com um objeto JSON dentro (alguns modelos escrevem antes/depois). */
export function extrairJson(bruto: unknown): unknown {
  if (bruto && typeof bruto === 'object') return bruto;
  if (typeof bruto !== 'string') throw new Error('resposta vazia');
  const t = bruto.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '');
  const ini = t.indexOf('{');
  const fim = t.lastIndexOf('}');
  if (ini < 0 || fim <= ini) throw new Error('sem JSON na resposta');
  return JSON.parse(t.slice(ini, fim + 1));
}

const PROIBIDOS = [/[[\]{}]/, /XXX/, /\bAtenciosamente\b/i, /\bPrezad[oa]s?\b/i];

const limpar = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Confere formato e conteúdo. Devolve a redação normalizada ou lança erro com o motivo. */
export function validarRedacao(bruto: unknown, modo: Modo): Redacao {
  const o = bruto as Partial<Redacao>;
  if (!o || !Array.isArray(o.paragrafos)) throw new Error('faltam parágrafos');
  const paragrafos = o.paragrafos.map((p) => limpar(String(p))).filter(Boolean);
  if (paragrafos.length < 1 || paragrafos.length > 6) throw new Error('número de parágrafos fora do limite');
  if (paragrafos.some((p) => p.length > 900)) throw new Error('parágrafo longo demais');
  const assunto = o.assunto ? limpar(String(o.assunto)) : undefined;
  if (modo === 'oficioCompleto' && !assunto) throw new Error('falta o assunto');
  if (assunto && assunto.length > 200) throw new Error('assunto longo demais');
  for (const t of [assunto ?? '', ...paragrafos]) {
    const r = PROIBIDOS.find((re) => re.test(t));
    if (r) throw new Error(`conteúdo proibido: ${r}`);
  }
  return {
    ...(modo === 'oficioCompleto' ? { assunto } : {}),
    paragrafos,
    resumo_simples: limpar(String(o.resumo_simples ?? '')),
    avisos: Array.isArray(o.avisos) ? o.avisos.map((a) => limpar(String(a))).filter(Boolean) : [],
  };
}

const numerosDe = (t: string) => new Set(t.match(/\d+/g) ?? []);

/** Números que aparecem na redação e não estavam na fala nem no contexto. */
export function numerosInventados(r: Redacao, relato: string, ctx: Contexto): string[] {
  const permitidos = numerosDe(`${relato} ${JSON.stringify(ctx)}`);
  const usados = numerosDe([r.assunto ?? '', ...r.paragrafos, r.resumo_simples].join(' '));
  return [...usados].filter((n) => !permitidos.has(n));
}

/** Último recurso: tira as frases com números inventados e registra o aviso. */
export function removerNumeros(r: Redacao, numeros: string[]): Redacao {
  const tem = (f: string) => numeros.some((n) => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(f));
  const semFrases = (p: string) => p.split(/(?<=[.!?])\s+/).filter((f) => !tem(f)).join(' ').trim();
  return {
    ...r,
    assunto: r.assunto && tem(r.assunto) ? r.assunto.replace(/\s*\d+\s*/g, ' ').trim() : r.assunto,
    paragrafos: r.paragrafos.map(semFrases).filter(Boolean),
    resumo_simples: tem(r.resumo_simples) ? '' : r.resumo_simples,
    avisos: [...r.avisos, `A inteligência artificial escreveu números que não foram ditos (${numeros.join(', ')}); esses trechos foram retirados.`],
  };
}

/** Avisos de estrutura (não bloqueiam, mas pedem revisão). */
export function avisosDeEstrutura(r: Redacao, modo: Modo, ctx: Contexto): string[] {
  if (modo !== 'oficioCompleto') return [];
  const a: string[] = [];
  const abertura = `${ctx.entidade_artigo} ${ctx.entidade_nome}`;
  if (!r.paragrafos[0]?.startsWith(abertura)) a.push('A abertura do ofício não segue o padrão; revise o primeiro parágrafo.');
  if (!r.paragrafos[r.paragrafos.length - 1]?.startsWith('Diante do exposto')) a.push('O último parágrafo não retoma o pedido; revise o fechamento.');
  return a;
}
