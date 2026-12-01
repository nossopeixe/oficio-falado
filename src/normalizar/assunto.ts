// Assunto do ofício falado pela pessoa → linha "Assunto:" no padrão da redação oficial.
// Só muda a forma (verbo → substantivo, maiúscula, ponto); nunca acrescenta informação.
import { limparFala } from './limparFala';

/** "a reforma" → "da reforma"; "um barco" → "barco"; "gelo" → "de gelo"; "do espaço" fica. */
function de(resto: string): string {
  if (/^(de|da|do|das|dos)\s/i.test(resto)) return resto.replace(/^\p{Lu}/u, (c) => c.toLowerCase());
  const m = resto.match(/^(a|o|as|os|um|uma|uns|umas)\s+(.*)$/i);
  if (!m) return `de ${resto}`;
  const art = m[1].toLowerCase();
  const mapa: Record<string, string> = { a: 'da ', o: 'do ', as: 'das ', os: 'dos ', um: 'de ', uma: 'de ', uns: 'de ', umas: 'de ' };
  return mapa[art] + m[2];
}

/** "o prefeito" → "ao prefeito"; "a prefeitura" → "à prefeitura". */
function a(resto: string): string {
  const m = resto.match(/^(a|o|as|os)\s+(.*)$/i);
  if (!m) return `a ${resto}`;
  const mapa: Record<string, string> = { a: 'à ', o: 'ao ', as: 'às ', os: 'aos ' };
  return mapa[m[1].toLowerCase()] + m[2];
}

/** "o apoio" → "pelo apoio". */
function por(resto: string): string {
  const m = resto.match(/^(a|o|as|os)\s+(.*)$/i);
  if (!m) return `por ${resto}`;
  const mapa: Record<string, string> = { a: 'pela ', o: 'pelo ', as: 'pelas ', os: 'pelos ' };
  return mapa[m[1].toLowerCase()] + m[2];
}

/** "da falta de gelo" → "a falta de gelo". */
function semDe(resto: string): string {
  return resto
    .replace(/^d(a|o|as|os)\s+/i, (_, x: string) => `${x.toLowerCase()} `)
    .replace(/^(de|sobre|que)\s+/i, '');
}

const REGRAS: Array<[RegExp, (r: string) => string]> = [
  [/^(?:marcar|agendar)\s+/i, (r) => `Solicitação de agendamento ${de(r)}`],
  [/^(?:liberar|libera[çc][aã]o)\s+/i, (r) => `Solicitação de liberação ${de(r)}`],
  [/^(?:autorizar|autoriza[çc][aã]o)\s+(?:para\s+)?/i, (r) => `Solicitação de autorização para ${r}`],
  [/^(?:doar|doa[çc][aã]o)\s+(?:de\s+)?/i, (r) => `Solicitação de doação ${de(r)}`],
  [/^(?:apoiar|apoio)\s+(?:para\s+|a\s+|à\s+|ao\s+)?/i, (r) => `Solicitação de apoio ${a(r).replace(/^a /, 'para ')}`],
  [/^(?:pedir|solicitar|requerer|requisitar|pedido|solicita[çc][aã]o)\s+/i, (r) => `Solicitação ${de(r)}`],
  [/^(?:convidar|convite)\s+(?=para\s)/i, (r) => `Convite ${r}`],
  [/^(?:convidar|convite\s+(?:a|à|ao|aos|às)?)\s*/i, (r) => `Convite ${a(r)}`],
  [/^(?:agradecer|agradecimento)\s+/i, (r) => (/\spel[oa]s?\s/.test(` ${r} `) ? `Agradecimento ${a(r)}` : `Agradecimento ${por(r)}`)],
  [/^(?:encaminhar|enviar|mandar|encaminhamento)\s+/i, (r) => `Encaminhamento ${de(r)}`],
  [/^(?:reclamar|reclama[çc][aã]o)\s+/i, (r) => `Reclamação sobre ${semDe(r)}`],
  [/^(?:denunciar|den[uú]ncia)\s+/i, (r) => `Denúncia sobre ${semDe(r)}`],
  [/^(?:informar|comunicar|avisar|comunica[çc][aã]o)\s+/i, (r) => (/^(?:de\s+)?que\s/i.test(r) ? `Comunicação de que ${r.replace(/^(?:de\s+)?que\s+/i, '')}` : `Comunicação sobre ${semDe(r)}`)],
];

// Começos que não fazem parte do assunto: "o assunto é", "é pra", "a gente quer"...
const COMECOS = [
  /^(?:é\s+)?(?:um\s+)?outro\s+assunto[,:]?\s*(?:que\s+é\s+|é\s+)?/i,
  /^(?:o\s+)?assunto\s+(?:é|seria)\s+/i,
  /^(?:é\s+)?(?:um\s+)?of[ií]cio\s+(?:para|pra|de)\s+(?=\p{L}+r\b)/iu,
  /^(?:é|seria)\s+(?:sobre\s+)?(?:para|pra)?\s*/i,
  /^(?:a\s+gente|n[oó]s|eu)\s+(?:quer|queremos|quero|precisa|precisamos|preciso)\s+(?:de\s+)?/i,
  /^(?:queremos|quero|precisamos|preciso|vamos|vou)\s+/i,
  /^sobre\s+/i,
];

/** Fala → assunto formal. Devolve null se não sobrar nada aproveitável. */
export function assunto(fala: string): string | null {
  let t = limparFala(fala).replace(/[.!?]+$/, '').trim()
    .replace(/[,\s]*\b(terminei|finalizei|acabei|é só isso|e só isso|pronto)$/i, '').trim();
  for (let i = 0; i < 3; i++) for (const re of COMECOS) t = t.replace(re, '');
  t = t.trim();
  if (t.replace(/[^\p{L}]/gu, '').length < 3) return null;
  let saida = t;
  for (const [re, fazer] of REGRAS) {
    const m = t.match(re);
    if (m) { const resto = t.slice(m[0].length).trim(); if (resto) saida = fazer(resto); break; }
  }
  saida = saida.replace(/\s+/g, ' ').trim();
  saida = saida.charAt(0).toLocaleUpperCase('pt-BR') + saida.slice(1);
  return /[.!?]$/.test(saida) ? saida : `${saida}.`;
}
