import { corrigirVocabulario } from './vocabulario';
import { espacos, limparChaves } from './texto';

// Muletas removidas da fala (como palavras inteiras).
const MULETAS = [
  /(^|[\s,])tipo assim(?=[\s,.!?]|$)/gi,
  /(^|[\s,])n[eé](?=[\s,.!?]|$)/gi,
  /(^|[\s,])h[aã]+(?=[\s,.!?]|$)/gi,
  /(^|[\s,])[aã]h+(?=[\s,.!?]|$)/gi,
  /(^|[\s,])hum+(?=[\s,.!?]|$)/gi,
  /(^|[\s,])ahn+(?=[\s,.!?]|$)/gi,
  /(^|[\s,])eh+(?=[\s,.!?]|$)/gi,
  /(^|[\s,])a[ií](?=[\s,.!?]|$)/gi,
];

// Forma oral → forma escrita (só as seguras).
const w = (padrao: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${padrao})(?![\\p{L}\\p{N}])`, 'giu');
const ORAL: Array<[RegExp, string]> = [
  [w('pros'), 'para os'],
  [w('pras'), 'para as'],
  [w('pro'), 'para o'],
  [w('pra'), 'para'],
  [w('tá'), 'está'],
  [w('tão(?=\\s+\\p{L}+ndo)'), 'estão'],
  [w('cê'), 'você'],
];

/** Limpa a transcrição: tira muletas, repetições e formas orais; corrige nomes; pontua. */
export function limparFala(fala: string): string {
  let t = ` ${limparChaves(fala)} `;
  for (const re of MULETAS) t = t.replace(re, '$1');
  t = t.replace(/^\s*(ent[aã]o|bom|olha|assim)[\s,]+/i, ' ');
  for (const [re, certo] of ORAL) t = t.replace(re, certo);
  t = t.replace(/\b(\p{L}+)(\s+\1\b)+/giu, '$1'); // "a a" → "a"
  t = corrigirVocabulario(espacos(t.replace(/\s+([,.!?;:])/g, '$1').replace(/,{2,}/g, ',')));
  t = t.replace(/^[,;\s]+/, '');
  if (!t) return '';
  // capitaliza o início de cada frase
  t = t.replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('pt-BR'));
  if (!/[.!?]$/.test(t)) t += '.';
  return t;
}

/** Primeira frase (até `max` palavras), sem pontuação final. */
export function primeiraFrase(texto: string, max = 12): string {
  const f = texto.split(/(?<=[.!?])\s+/)[0] ?? '';
  const ps = f.replace(/[.!?]+$/, '').split(/\s+/).filter(Boolean);
  return ps.slice(0, max).join(' ');
}
