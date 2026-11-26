import { palavras, semAcento } from './texto';

const NEG = new Set(['nao', 'errado', 'errada', 'negativo', 'muda', 'mudar', 'trocar', 'troca', 'corrigir', 'corrige', 'nunca']);
const POS = new Set([
  'sim', 'isso', 'certo', 'certa', 'certinho', 'correto', 'correta', 'pode', 'positivo', 'uhum', 'aham', 'e',
  'exato', 'exatamente', 'confirmo', 'confirma', 'beleza', 'ok', 'okay', 'perfeito', 'claro', 'esta', 'ta', 'tudo',
]);
const DUVIDA = ['nao sei', 'sei la', 'nao entendi', 'como assim', 'repete'];

/**
 * Interpreta uma resposta de sim/não falada.
 * @returns true (sim), false (não) ou null (não deu para entender — perguntar de novo).
 */
export function simNao(fala: string): boolean | null {
  const t = semAcento(fala.toLowerCase());
  if (DUVIDA.some((d) => t.includes(d))) return null;
  if (t.includes('nada disso')) return false;
  const ps = palavras(t);
  if (!ps.length) return null;
  if (ps.some((p) => NEG.has(p))) return false;
  // "é" sozinho ou junto de outra palavra positiva; "tá"/"está" só contam com "certo"/"bom"/"ótimo".
  const fortes = ps.filter((p) => POS.has(p) && !['e', 'esta', 'ta', 'tudo'].includes(p));
  if (fortes.length) return true;
  if (ps.length <= 2 && ps[0] === 'e') return true; // "é", "é sim"
  if (ps.some((p) => ['bom', 'otimo', 'bem'].includes(p))) return true; // "tá bom", "está ótimo"
  return null;
}
