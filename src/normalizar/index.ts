import type { NomeNormalizador } from '../tipos';
import { data } from './datas';
import { assunto } from './assunto';
import { cargo, nomeProprio, orgao, razaoSocial, sigla } from './nomes';
import { numero } from './numeros';
import { limparChaves } from './texto';

export { simNao } from './simNao';
export { numero, extensoFeminino } from './numeros';
export { data, dataExtenso, hojeIso, MESES } from './datas';
export { nomeProprio, razaoSocial, orgao, cargo, sigla, tipoDaEntidade } from './nomes';
export { assunto } from './assunto';
export { limparFala, primeiraFrase } from './limparFala';
export { corrigirVocabulario, VOCABULARIO } from './vocabulario';

/** Respostas que significam "não tem" numa pergunta opcional. */
export function eVazio(fala: string): boolean {
  const t = fala.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\s]/gu, ' ').trim();
  return /^(nao|nao sei|nao tem|nenhum|nenhuma|ninguem|nada|sem nome|pula|pular)( (sei|tem|nao))?$/.test(t);
}

/**
 * Aplica o normalizador indicado em modelos.json.
 * Devolve string pronta para o ofício, ou null quando não deu para entender.
 */
export function normalizar(nome: NomeNormalizador | undefined, fala: string): string | null {
  const t = fala.trim();
  if (!t) return null;
  switch (nome) {
    case 'numero': { const n = numero(t); return n === null || n <= 0 ? null : String(n); }
    case 'data': return data(t);
    case 'nomeProprio': return nomeProprio(t);
    case 'razaoSocial': return razaoSocial(t);
    case 'orgao': return orgao(t);
    case 'cargo': return cargo(t);
    case 'sigla': { const s = sigla(t); return s.length >= 2 ? s : null; }
    case 'assunto': return assunto(t);
    default: return limparChaves(t);
  }
}
