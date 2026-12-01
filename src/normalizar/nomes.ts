import { corrigirVocabulario } from './vocabulario';
import { espacos, limparChaves, semAcento } from './texto';

const PARTICULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'di', 'du', 'van', 'von']);
// Em nomes de órgãos: "Gerência da Petrobras em Macaé", "Secretaria de Pesca na Ilha"
const PARTICULAS_ORGAO = new Set(['em', 'no', 'na', 'nos', 'nas', 'para', 'com', 'ao', 'aos', 'à', 'às']);
const SIGLAS = new Set([
  'IBAMA', 'ICMBIO', 'INEA', 'UENF', 'UFF', 'IPEAD', 'INSS', 'RGP', 'MPA', 'SEAP', 'MPF', 'MPRJ', 'COOPACAF',
  'PEA', 'GT', 'CNPJ', 'CPF', 'RJ', 'SPU', 'DPU', 'ANP', 'FIPERJ', 'EMATER', 'SEBRAE', 'SENAR', 'CRAS', 'CREAS',
]);

const capital = (p: string) => (p ? p[0].toLocaleUpperCase('pt-BR') + p.slice(1) : p);

function titulo(texto: string, siglas = false): string {
  return espacos(texto)
    .split(' ')
    .map((p, i) => {
      const lower = p.toLocaleLowerCase('pt-BR');
      if (siglas && SIGLAS.has(semAcento(p).toUpperCase())) return p.toUpperCase() === 'ICMBIO' ? 'ICMBio' : p.toUpperCase();
      if (i > 0 && (PARTICULAS.has(lower) || (siglas && PARTICULAS_ORGAO.has(lower)))) return lower;
      return lower.split('-').map(capital).join('-');
    })
    .join(' ');
}

/** "gizelle maria peres" → "Gizelle Maria Peres" */
export function nomeProprio(fala: string): string {
  return titulo(limparChaves(fala).replace(/[.,;:!?]+$/g, ''));
}

/** Nome de empresa em maiúsculas, com "LTDA.", "S.A.", "&". */
export function razaoSocial(fala: string): string {
  let t = ` ${espacos(limparChaves(fala)).replace(/[.,;:!?]+$/g, '')} `;
  t = t.replace(/\s+e\s+comercial\s+/gi, ' & ');
  t = t.replace(/\s+limitada\s*$/i, ' LTDA. ').replace(/\s+ltda\.?\s*$/i, ' LTDA. ');
  t = t.replace(/\s+s\.?\s?a\.?\s*$/i, ' S.A. ');
  t = t.replace(/\s+eireli\s*$/i, ' EIRELI ');
  return espacos(t.toLocaleUpperCase('pt-BR'));
}

/** Órgão ou empresa destinatária: capitaliza, mantém siglas, corrige vocabulário. Nunca acrescenta palavras. */
export function orgao(fala: string): string {
  const t = corrigirVocabulario(limparChaves(fala).replace(/[.;:!?]+$/g, ''));
  const tt = titulo(t, true);
  // corrigirVocabulario pode ter posto nomes próprios com maiúscula; reaplica para preservar
  const r = corrigirVocabulario(tt).replace(/^(a|o|à|ao|para a|para o|pra|pro)\s+/i, '').replace(/^./, (c) => c.toUpperCase());
  // Só "Petrobras": usa o nome oficial da empresa (como no ofício pronto)
  return /^petrobras$/i.test(r) ? 'Petróleo Brasileiro S.A. – PETROBRAS' : r;
}

const CARGOS: Array<[RegExp, string]> = [
  [/vice[\s-]?presidente/i, 'Vice-Presidente'],
  [/presidente/i, 'Presidente'],
  [/primeir[oa]\s+secret[aá]ri[oa]/i, 'Primeiro(a) Secretário(a)'],
  [/secret[aá]ri[oa]/i, 'Secretário(a)'],
  [/tesoureir[oa]/i, 'Tesoureiro(a)'],
  [/diretor[a]?/i, 'Diretor(a)'],
  [/coordenador[a]?/i, 'Coordenador(a)'],
];

/** "vice presidente" → "Vice-Presidente"; cargo não reconhecido → capitalizado como foi dito. */
export function cargo(fala: string): string {
  const t = limparChaves(fala);
  for (const [re, certo] of CARGOS) if (re.test(t)) {
    // gênero explícito quando dito: "secretária" → "Secretária"
    if (/secret[aá]ria\b/i.test(t) && certo === 'Secretário(a)') return 'Secretária';
    if (/secret[aá]rio\b/i.test(t) && certo === 'Secretário(a)') return 'Secretário';
    if (/tesoureira\b/i.test(t) && certo === 'Tesoureiro(a)') return 'Tesoureira';
    if (/tesoureiro\b/i.test(t) && certo === 'Tesoureiro(a)') return 'Tesoureiro';
    if (/diretora\b/i.test(t) && certo === 'Diretor(a)') return 'Diretora';
    if (/diretor\b/i.test(t) && certo === 'Diretor(a)') return 'Diretor';
    return certo;
  }
  return titulo(t);
}

/** Sigla falada ou soletrada: "coop mab", "c o o p m a b", "coopmab." → "COOPMAB". */
export function sigla(fala: string): string {
  return semAcento(limparChaves(fala)).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Tipo, artigo e preposição a partir do nome: "Colônia de Pescadores Z-4" → Colônia, A, da. */
export function tipoDaEntidade(nome: string): { tipo: string; artigo: string; prep: string } {
  const primeira = semAcento(nome.trim().split(/\s+/)[0] ?? '').toLowerCase();
  const masculinos: Record<string, string> = { sindicato: 'Sindicato', instituto: 'Instituto', grupo: 'Grupo', nucleo: 'Núcleo', coletivo: 'Coletivo', movimento: 'Movimento' };
  if (masculinos[primeira]) return { tipo: masculinos[primeira], artigo: 'O', prep: 'do' };
  const femininos: Record<string, string> = { cooperativa: 'Cooperativa', colonia: 'Colônia', associacao: 'Associação', federacao: 'Federação', comunidade: 'Comunidade' };
  return { tipo: femininos[primeira] ?? 'Cooperativa', artigo: 'A', prep: 'da' };
}
