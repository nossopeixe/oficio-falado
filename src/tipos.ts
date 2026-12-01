// Tipos de modelos.json e entidades.json (ver PROMPT_MESTRE.md, seções 3 e 7).

export type NomeNormalizador = 'numero' | 'data' | 'nomeProprio' | 'razaoSocial' | 'orgao' | 'cargo' | 'sigla' | 'assunto';
export type ModoIA = 'complemento' | 'oficioCompleto';

interface PerguntaBase {
  id: string;
  texto: string;
  fala: string;
}

export interface PerguntaConfirmar extends PerguntaBase {
  tipo: 'confirmarValor';
  campos: string[];
  seNao: Pergunta[];
}

export interface PerguntaEscolher extends PerguntaBase {
  tipo: 'escolher';
  campo: string;
  opcoes: number[];
  padrao: number;
  derivar?: Record<string, string>;
}

export interface PerguntaFalar extends PerguntaBase {
  tipo: 'falar';
  campo: string;
  normalizar?: NomeNormalizador;
  opcional?: boolean;
  /** Não pergunta se o valor já veio preenchido (ex.: assunto falado na tela "Qual ofício?"). */
  pularSePreenchido?: boolean;
}

export interface PerguntaRelato extends PerguntaBase {
  tipo: 'relatoLivre';
  campo: string;
  modoIA: ModoIA;
  opcional?: boolean;
}

export type Pergunta = PerguntaConfirmar | PerguntaEscolher | PerguntaFalar | PerguntaRelato;

export interface Modelo {
  id: string;
  arquivo: string;
  icone: 'plataforma' | 'calculadora' | 'microfone' | string;
  titulo: string;
  /** Linha pequena no cartão (ex.: "Exemplo pronto", "Você fala o assunto"). */
  subtitulo?: string;
  falaCartao: string;
  pedidoResumo?: string;
  fixos: Record<string, string>;
  perguntas: Pergunta[];
}

export interface CatalogoModelos {
  versao: number;
  modelos: Modelo[];
  perguntasComuns: Pergunta[];
}

export interface Signatario {
  nome: string;
  cargo: string;
  padrao?: boolean;
}

/** Município do PEA Pescarte. `falado`: outras formas de dizer (ex.: "búzios", "campos"). */
export interface Municipio {
  id: string;
  nome: string;
  uf: string;
  falado?: string[];
}

/** Cooperativa, colônia ou associação. Campos vazios: o app pergunta (nome) ou omite a linha (CNPJ, endereço). */
export interface Entidade {
  id: string;
  /** Municípios onde atua (ids de `municipios`). */
  municipios?: string[];
  nome: string;
  sigla: string;
  tipo: string;
  artigo: string;
  prep: string;
  cnpj: string;
  endereco: string;
  /** Contabilidade da cooperativa (sugerida no ofício à contabilidade). */
  contabilidade?: { empresa: string; ac?: string };
  /** Cidade da linha da data, se diferente do município escolhido. */
  cidadeDaAssinatura?: string;
  /** Criada neste celular (pela fala ou no modo técnico). */
  local?: boolean;
  /** Formato antigo (versão 1): um município só. */
  municipio?: string;
  uf?: string;
  ultimoNumeroOficio?: { ano: number; numero: number };
  signatarios?: Signatario[];
}

export interface CatalogoEntidades {
  versao: number;
  faseAtual: string;
  entidadePadrao: string;
  municipios: Municipio[];
  entidades: Entidade[];
}

/** Resultado de uma redação (IA ou redator local). */
export interface Redacao {
  assunto?: string;
  paragrafos: string[];
  resumo_simples: string;
  avisos: string[];
  origem: 'ia' | 'local';
}

export type Valor = string | number | string[];
export type Valores = Record<string, Valor>;
