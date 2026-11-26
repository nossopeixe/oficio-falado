// Vocabulário do território: corrige erros típicos de transcrição e serve de dica
// para o Whisper e para a IA. Compartilhado com o Worker (worker/src/vocabulario.ts importa daqui).

export const VOCABULARIO = [
  'Pescarte', 'PEA Pescarte', 'Petrobras', 'IBAMA', 'ICMBio', 'INEA', 'UENF', 'IPEAD', 'COOPACAF',
  'colônia de pescadores', 'defeso', 'seguro-defeso', 'RGP', 'Assembleia Geral Ordinária',
  'Grupo de Trabalho', 'rampa de embarque', 'Canal do Itajuru', 'Arraial do Cabo', 'Armação dos Búzios',
  'Cabo Frio', 'Campos dos Goytacazes', 'Carapebus', 'Macaé', 'Quissamã', 'Rio das Ostras',
  'São Francisco de Itabapoana', 'São João da Barra',
];

// Fronteira de palavra que entende acentos (o \b do JavaScript não entende "é", "ã"...).
const re = (padrao: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${padrao})(?![\\p{L}\\p{N}])`, 'giu');

/** Correções aplicadas a qualquer texto falado (ordem importa). */
export const CORRECOES: Array<[RegExp, string]> = [
  [re('p\\s?e\\s?a\\s+pes\\s?carte'), 'PEA Pescarte'],
  [re('pes\\s?cart[ei]'), 'Pescarte'],
  [re('(?:copa\\s?caf|coopa\\s?caf|co\\s?paca\\s?f|coopacaf)'), 'COOPACAF'],
  [re('petro\\s?br[aá]s'), 'Petrobras'],
  [re('i\\s?bama'), 'IBAMA'],
  [re('icm\\s?bio'), 'ICMBio'],
  [re('i\\s?nea'), 'INEA'],
  [re('(?:u\\s?e\\s?n\\s?f|uenf)'), 'UENF'],
  [re('(?:i\\s?pead|ipeade)'), 'IPEAD'],
  [re('ita\\s?ju\\s?ru'), 'Itajuru'],
  [re('arraial do cabo'), 'Arraial do Cabo'],
  [re('arma[cç][aã]o dos b[uú]zios'), 'Armação dos Búzios'],
  [re('b[uú]zios'), 'Búzios'],
  [re('cabo frio'), 'Cabo Frio'],
  [re('campos dos goytacazes|campos dos goitacazes'), 'Campos dos Goytacazes'],
  [re('carapebus'), 'Carapebus'],
  [re('maca[eé]'), 'Macaé'],
  [re('quissam[aã]'), 'Quissamã'],
  [re('rio das ostras'), 'Rio das Ostras'],
  [re('s[aã]o francisco de itabapoana'), 'São Francisco de Itabapoana'],
  [re('s[aã]o jo[aã]o da barra'), 'São João da Barra'],
];

export function corrigirVocabulario(texto: string): string {
  return CORRECOES.reduce((t, [re, certo]) => t.replace(re, certo), texto);
}
