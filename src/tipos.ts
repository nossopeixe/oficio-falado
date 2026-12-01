// Tipos de modelos.json e entidades.json (ver PROMPT_MESTRE.md, seções 3 e 7).

export type NomeNormalizador = 'numero' | 'data' | 'nomeProprio' | 'razaoSocial' | 'orgao' | 'cargo';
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

export interface Entidade {
  id: string;
  nome: string;
  sigla: string;
  tipo: string;
  artigo: string;
  prep: string;
  cnpj: string;
  endereco: string;
  municipio: string;
  uf: string;
  cidadeDaAssinatura: string;
  /** Não usados desde que o número sai como XX e o assinante é perguntado a cada ofício. */
  ultimoNumeroOficio?: { ano: number; numero: number };
  signatarios?: Signatario[];
}

export interface CatalogoEntidades {
  versao: number;
  faseAtual: string;
  entidadePadrao: string;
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
