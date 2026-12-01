import { dataExtenso, extensoFeminino } from '../normalizar';
import type { Entidade, Modelo, Valor, Valores } from '../tipos';

/** Substitui {campo} pelos valores; campos desconhecidos ficam como estão (o teste de modelos acusa). */
export function interpolar(texto: string, dados: Valores): string {
  return texto.replace(/\{(\w+)\}/g, (inteiro, chave: string) => {
    const v = dados[chave];
    if (v === undefined || v === null) return inteiro;
    return Array.isArray(v) ? v.join(' ') : String(v);
  });
}

/** Tags vindas da entidade (ver PROMPT_MESTRE, seção 7). */
export function tagsDaEntidade(e: Entidade, fase: string): Valores {
  return {
    entidade_nome: e.nome,
    entidade_nome_maiusculo: e.nome.toLocaleUpperCase('pt-BR'),
    entidade_sigla: e.sigla,
    entidade_tipo: e.tipo,
    entidade_artigo: e.artigo,
    entidade_prep: e.prep,
    entidade_cnpj: e.cnpj,
    entidade_endereco: e.endereco,
    municipio: e.municipio,
    municipio_uf: `${e.municipio}/${e.uf}`,
    cidade: e.cidadeDaAssinatura || e.municipio,
    fase,
  };
}

/** Funções de derivação usadas em modelos.json › "derivar". */
export const DERIVACOES: Record<string, (v: Valor) => string> = {
  extensoFeminino: (v) => extensoFeminino(Number(v)),
};

/** Valores derivados fixos (não declarados no JSON). */
function derivadosFixos(v: Valores): Valores {
  const d: Valores = {};
  if (typeof v.data_iso === 'string' && v.data_iso) d.data_extenso = dataExtenso(v.data_iso);
  // "Presidente da Cooperativa … (SIGLA)"; sem cargo, só "Cooperativa … (SIGLA)" (preenche à mão se quiser).
  const cargo = String(v.signatario_cargo ?? '').trim();
  const entidade = `${v.entidade_nome} (${v.entidade_sigla})`;
  d.signatario_linha = cargo ? `${cargo} ${v.entidade_prep} ${entidade}` : entidade;
  return d;
}

/**
 * Monta o objeto completo de dados para o docxtemplater e para as falas:
 * entidade → fixos → respostas → derivados → interpolação repetida (resolve "{destinatario_empresa}").
 */
export function montarDados(modelo: Modelo, entidade: Entidade, fase: string, valores: Valores): Valores {
  const dados: Valores = { ...tagsDaEntidade(entidade, fase), ...modelo.fixos, ...valores };
  for (const p of modelo.perguntas) {
    if (p.tipo === 'escolher' && p.derivar && dados[p.campo] !== undefined) {
      for (const [alvo, fn] of Object.entries(p.derivar)) {
        const f = DERIVACOES[fn];
        if (!f) throw new Error(`Derivação desconhecida em modelos.json: ${fn}`);
        dados[alvo] = f(dados[p.campo]);
      }
    }
  }
  Object.assign(dados, derivadosFixos(dados));
  for (let i = 0; i < 3; i++) {
    for (const [k, v] of Object.entries(dados)) {
      if (typeof v === 'string' && v.includes('{')) dados[k] = interpolar(v, dados);
    }
  }
  if (modelo.pedidoResumo) dados.pedido_resumo = interpolar(modelo.pedidoResumo, dados);
  return dados;
}
