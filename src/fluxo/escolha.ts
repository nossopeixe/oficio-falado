// Tela "Qual ofício?": entender o que a pessoa falou (exemplo pronto, outro assunto, ou o próprio assunto).
import { assunto as formatarAssunto } from '../normalizar';
import { semAcento } from '../normalizar/texto';
import type { Modelo } from '../tipos';

export interface Escolha { modelo: Modelo; assunto?: string }

const OUTRO_ORGAO = /prefeitur|secretari|camara|vereador|inea|icmbio|ibama|marinha|capitania|ministerio|governo|empresa|colonia|associac|universidade|uenf|uff|banco|sebrae|senar|emater|fiperj/;

/**
 * Entende a fala da tela "Qual ofício?":
 * "o da Petrobras" / "contabilidade" → os exemplos prontos;
 * "outro assunto" → Outro assunto (o app pergunta qual);
 * qualquer outro pedido falado ("quero pedir gelo para a cooperativa") → Outro assunto já com o assunto.
 */
export function escolhaPelaFala(fala: string, modelos: Modelo[]): Escolha | null {
  const t = ` ${semAcento(fala.toLowerCase()).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const palavras = t.trim().split(' ').filter(Boolean);
  const achar = (id: string) => modelos.find((m) => m.id === id);
  const livre = achar('livre');
  if (/contab|contador|assembl/.test(t)) { const m = achar('contadora_ago'); if (m) return { modelo: m }; }
  const curto = palavras.length <= 4;
  const reuniaoGT = /grupo de trabalho| gt |reunio?e?s? do gt/.test(t) || (/reuni/.test(t) && /petro/.test(t));
  if ((reuniaoGT || (curto && /petro/.test(t))) && !OUTRO_ORGAO.test(t)) { const m = achar('petrobras_gt'); if (m) return { modelo: m }; }
  if (!livre) return null;
  // "outro", "outro assunto", "é outra coisa": só escolhe o cartão; o assunto vem depois
  const resto = t.replace(/^\s*(e\s+)?(um\s+|uma\s+)?(outr[oa]s?|diferente|novo|livre)(\s+(assunto|coisa|pedido|oficio|tipo))?\s*(que\s+e\s+|e\s+)?/, ' ').trim();
  if (resto.split(' ').filter(Boolean).length < 2) return /outr|diferente|livre|novo/.test(t) ? { modelo: livre } : null;
  // Fala com conteúdo: vira o assunto
  const semInicio = fala.replace(/^\s*(é\s+)?(um\s+|uma\s+)?(outr[oa]s?|diferente|novo)(\s+(assunto|coisa|pedido|ofício|oficio|tipo))?[\s,:]*(que\s+é\s+|é\s+)?/i, '');
  const a = formatarAssunto(semInicio);
  return a ? { modelo: livre, assunto: a } : { modelo: livre };
}

/** Compatibilidade: só o modelo. */
export const modeloPelaFala = (fala: string, modelos: Modelo[]): Modelo | null => escolhaPelaFala(fala, modelos)?.modelo ?? null;

