import { limparFala, primeiraFrase } from '../normalizar';
import type { ModoIA, Redacao } from '../tipos';

export interface ContextoRedacao {
  entidade_artigo: string;
  entidade_nome: string;
  entidade_sigla: string;
  municipio: string;
  destinatario?: string;
  ac?: string;
  modelo_titulo: string;
  pedido_do_modelo?: string;
  /** Assunto escolhido pela pessoa (modo oficioCompleto). */
  assunto?: string;
}

export const AVISO_SEM_IA = 'Texto escrito sem revisão automática (sem inteligência artificial).';

/** Redator simples, sem IA e sem internet (PROMPT_MESTRE, seção 9.4). */
export function redigirLocal(modo: ModoIA, relato: string, ctx: ContextoRedacao): Redacao {
  const texto = limparFala(relato);
  const resumo = primeiraFrase(texto, 25);
  if (modo === 'complemento') {
    return { paragrafos: texto ? [texto] : [], resumo_simples: resumo ? `${resumo}.` : '', avisos: [AVISO_SEM_IA], origem: 'local' };
  }
  const assuntoBase = primeiraFrase(texto, 12);
  const assunto = ctx.assunto?.trim() || `Solicitação – ${assuntoBase.charAt(0).toLocaleLowerCase('pt-BR') + assuntoBase.slice(1)}.`;
  const pedido = /^solicita/i.test(assunto);
  const quem = ctx.entidade_sigla && ctx.entidade_nome ? `${ctx.entidade_nome} – ${ctx.entidade_sigla}` : ctx.entidade_nome || ctx.entidade_sigla;
  const abertura = `${ctx.entidade_artigo} ${quem}, por meio de sua representação legal, ` +
    (pedido ? 'vem, respeitosamente, apresentar a seguinte solicitação:' : 'vem, respeitosamente, expor o que segue:');
  const fecho = pedido
    ? 'Diante do exposto, solicita-se a apreciação do presente pedido e a adoção das providências cabíveis.'
    : 'Diante do exposto, coloca-se à disposição para os esclarecimentos que se fizerem necessários.';
  return {
    assunto,
    paragrafos: [abertura, texto, fecho],
    resumo_simples: resumo ? `${resumo}.` : '',
    avisos: [AVISO_SEM_IA],
    origem: 'local',
  };
}
