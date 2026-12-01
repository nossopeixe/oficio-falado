// Máquina de estados do questionário (PROMPT_MESTRE, seção 7).
// Estado serializável (vai para o localStorage a cada passo).

import type { CatalogoModelos, Modelo, Pergunta, Redacao, Valores } from '../tipos';

export interface EstadoFluxo {
  modeloId: string;
  entidadeId?: string; // cooperativa escolhida (o histórico regera com ela)
  municipioId?: string; // município de atuação escolhido
  fila: string[]; // caminhos das perguntas: "confirma_destino" ou "confirma_destino>empresa"
  pos: number;
  valores: Valores;
  redacoes: Record<string, Redacao>; // por campo de relatoLivre
  relatos: Record<string, string>; // fala original, por campo
  voltarParaRevisao: boolean;
  iniciadoEm: string;
}

export const todasPerguntas = (modelo: Modelo, cat: CatalogoModelos) => [...modelo.perguntas, ...cat.perguntasComuns];

/** Acha a pergunta pelo caminho "pai>filho". */
export function acharPergunta(caminho: string, modelo: Modelo, cat: CatalogoModelos): Pergunta {
  const partes = caminho.split('>');
  let lista: Pergunta[] = todasPerguntas(modelo, cat);
  let atual: Pergunta | undefined;
  for (const id of partes) {
    atual = lista.find((p) => p.id === id);
    if (!atual) throw new Error(`Pergunta não encontrada: ${caminho}`);
    lista = atual.tipo === 'confirmarValor' ? atual.seNao : [];
  }
  return atual!;
}

/** Campos que as perguntas do modelo (e as comuns) preenchem. */
export function camposDoModelo(modelo: Modelo, cat: CatalogoModelos): Set<string> {
  const out = new Set<string>();
  const visitar = (ps: Pergunta[]) => ps.forEach((p) => {
    if ('campo' in p) out.add(p.campo);
    if (p.tipo === 'confirmarValor') { p.campos.forEach((c) => out.add(c)); visitar(p.seNao); }
  });
  visitar(todasPerguntas(modelo, cat));
  return out;
}

export function iniciar(
  modelo: Modelo, cat: CatalogoModelos, valoresIniciais: Valores,
  origem: { entidadeId?: string; municipioId?: string } = {},
): EstadoFluxo {
  const valores: Valores = { ...valoresIniciais };
  for (const p of todasPerguntas(modelo, cat)) {
    if (p.tipo === 'escolher' && valores[p.campo] === undefined) valores[p.campo] = p.padrao;
    if (p.tipo === 'relatoLivre' && valores[p.campo] === undefined) valores[p.campo] = [];
  }
  // "Está certo?" sem nada para confirmar (ex.: cooperativa sem contabilidade cadastrada): pergunta direto.
  const fila = todasPerguntas(modelo, cat).flatMap((p) => {
    if (p.tipo === 'confirmarValor' && valores[p.campos[0]] === '') return p.seNao.map((s) => `${p.id}>${s.id}`);
    // Assunto já falado na tela "Qual ofício?": não pergunta de novo.
    if (p.tipo === 'falar' && p.pularSePreenchido && typeof valores[p.campo] === 'string' && String(valores[p.campo]).trim()) return [];
    return [p.id];
  });
  return {
    modeloId: modelo.id,
    ...origem,
    fila,
    pos: 0,
    valores,
    redacoes: {},
    relatos: {},
    voltarParaRevisao: false,
    iniciadoEm: new Date().toISOString(),
  };
}

export const terminou = (e: EstadoFluxo) => e.pos >= e.fila.length;
export const caminhoAtual = (e: EstadoFluxo) => e.fila[e.pos];

/** Resposta de um confirmarValor. */
export function confirmar(e: EstadoFluxo, sim: boolean, modelo: Modelo, cat: CatalogoModelos): EstadoFluxo {
  const caminho = caminhoAtual(e);
  const p = acharPergunta(caminho, modelo, cat);
  if (p.tipo !== 'confirmarValor') throw new Error('confirmar() em pergunta que não é de confirmação');
  if (sim) return { ...e, pos: e.pos + 1 };
  const subs = p.seNao.map((s) => `${caminho}>${s.id}`);
  const fila = [...e.fila.slice(0, e.pos + 1), ...subs, ...e.fila.slice(e.pos + 1)];
  return { ...e, fila, pos: e.pos + 1 };
}

/** Grava o valor de um campo e avança. */
export function responder(e: EstadoFluxo, campo: string, valor: Valores[string]): EstadoFluxo {
  return { ...e, valores: { ...e.valores, [campo]: valor }, pos: e.pos + 1 };
}

/** Grava o resultado de um relato livre (IA ou local) e avança. */
export function responderRelato(e: EstadoFluxo, campo: string, relato: string, r: Redacao): EstadoFluxo {
  const valores: Valores = { ...e.valores, [campo]: r.paragrafos };
  // O assunto escolhido pela pessoa vale; o da redação só entra quando ninguém escolheu.
  if (r.assunto && !String(e.valores.assunto ?? '').trim()) valores.assunto = r.assunto;
  return {
    ...e,
    valores,
    redacoes: { ...e.redacoes, [campo]: r },
    relatos: { ...e.relatos, [campo]: relato },
    pos: e.pos + 1,
  };
}

export function pular(e: EstadoFluxo, campo: string): EstadoFluxo {
  const redacoes = { ...e.redacoes };
  delete redacoes[campo];
  return { ...e, valores: { ...e.valores, [campo]: [] }, redacoes, pos: e.pos + 1 };
}

export function voltar(e: EstadoFluxo): EstadoFluxo {
  if (e.pos === 0) return e;
  // Se a anterior é uma subpergunta, volta até o "Está certo?" de origem e tira as subperguntas da fila.
  let pos = e.pos - 1;
  let fila = e.fila;
  const anterior = fila[pos];
  if (anterior.includes('>') && fila.includes(anterior.split('>')[0])) {
    const pai = anterior.split('>')[0];
    const iPai = fila.indexOf(pai);
    fila = fila.filter((c, i) => i <= iPai || !c.startsWith(`${pai}>`));
    pos = iPai;
  }
  return { ...e, fila, pos };
}

/** Da revisão: refazer uma pergunta. Um "Está certo?" vai direto às subperguntas. */
export function editar(e: EstadoFluxo, caminho: string, modelo: Modelo, cat: CatalogoModelos): EstadoFluxo {
  const p = acharPergunta(caminho, modelo, cat);
  const fila = p.tipo === 'confirmarValor' ? p.seNao.map((s) => `${caminho}>${s.id}`) : [caminho];
  return { ...e, fila, pos: 0, voltarParaRevisao: true };
}

/** Lista para a tela "Mudar alguma coisa": perguntas de primeiro nível com o valor atual. */
export function itensEditaveis(modelo: Modelo, cat: CatalogoModelos): Pergunta[] {
  return todasPerguntas(modelo, cat);
}
