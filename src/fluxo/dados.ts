import { dataExtenso, extensoFeminino } from '../normalizar';
import type { CatalogoModelos, Entidade, Modelo, Municipio, Valor, Valores } from '../tipos';
import { camposDoModelo } from './motor';

/** Substitui {campo} pelos valores; campos desconhecidos ficam como estão (o teste de modelos acusa). */
export function interpolar(texto: string, dados: Valores): string {
  return texto.replace(/\{(\w+)\}/g, (inteiro, chave: string) => {
    const v = dados[chave];
    if (v === undefined || v === null) return inteiro;
    return Array.isArray(v) ? v.join(' ') : String(v);
  });
}

/**
 * Tags vindas da cooperativa e do município escolhidos (ver PROMPT_MESTRE, seção 7).
 * Serve para qualquer cooperativa: sem nome completo usa a sigla; sem CNPJ/endereço, as linhas somem do ofício.
 */
export function tagsDaEntidade(e: Entidade, m: Municipio | undefined, fase: string): Valores {
  const nome = e.nome.trim();
  const sigla = e.sigla.trim();
  const nomeOuSigla = nome || sigla || 'Cooperativa';
  const comSigla = nome && sigla ? `${nome} (${sigla})` : nomeOuSigla;
  const municipio = m?.nome ?? e.municipio ?? '';
  const uf = m?.uf ?? e.uf ?? 'RJ';
  return {
    entidade_nome: nomeOuSigla,
    entidade_nome_maiusculo: nomeOuSigla.toLocaleUpperCase('pt-BR'),
    entidade_sigla: sigla,
    entidade_cabecalho: comSigla.toLocaleUpperCase('pt-BR').replace(`(${sigla.toLocaleUpperCase('pt-BR')})`, `(${sigla})`),
    entidade_nome_sigla: nome && sigla ? `${nome} – ${sigla}` : nomeOuSigla,
    entidade_com_sigla: comSigla,
    entidade_curta: sigla || e.tipo || 'Cooperativa',
    entidade_tipo: e.tipo || 'Cooperativa',
    entidade_artigo: e.artigo || 'A',
    entidade_prep: e.prep || 'da',
    entidade_cnpj: e.cnpj?.trim() ?? '',
    entidade_endereco: e.endereco?.trim() ?? '',
    municipio,
    municipio_uf: municipio ? `${municipio}/${uf}` : uf,
    cidade: e.cidadeDaAssinatura || municipio,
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
  const entidade = String(v.entidade_com_sigla ?? v.entidade_nome ?? '');
  d.signatario_linha = cargo ? `${cargo} ${v.entidade_prep} ${entidade}` : entidade;
  return d;
}

/**
 * Monta o objeto completo de dados para o docxtemplater e para as falas:
 * entidade → fixos → respostas → derivados → interpolação repetida (resolve "{destinatario_empresa}").
 */
export function montarDados(modelo: Modelo, entidade: Entidade, municipio: Municipio | undefined, fase: string, valores: Valores): Valores {
  const dados: Valores = { ...tagsDaEntidade(entidade, municipio, fase), ...modelo.fixos, ...valores };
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

/** Valores iniciais que dependem da cooperativa (ex.: contabilidade já cadastrada). */
export function valoresDaEntidade(e: Entidade): Valores {
  return {
    destinatario_empresa: e.contabilidade?.empresa ?? '',
    ac: e.contabilidade?.ac ?? '',
  };
}

/**
 * Valores com que um ofício começa: número "XX" (à mão), data de hoje, assinante em branco (perguntado)
 * e, da cooperativa, só o que este modelo pergunta (ex.: contabilidade só no ofício à contabilidade).
 */
export function valoresIniciais(modelo: Modelo, cat: CatalogoModelos, e: Entidade, dataIso: string): Valores {
  const campos = camposDoModelo(modelo, cat);
  const daEntidade = Object.fromEntries(Object.entries(valoresDaEntidade(e)).filter(([k]) => campos.has(k)));
  return {
    numero: 'XX',
    ano: dataIso.slice(0, 4),
    data_iso: dataIso,
    signatario_nome: '',
    signatario_cargo: '',
    ...daEntidade,
  };
}
