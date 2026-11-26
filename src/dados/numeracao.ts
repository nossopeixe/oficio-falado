import type { Entidade } from '../tipos';
import { gravar, ler } from './armazenamento';

type Mapa = Record<string, Record<string, number>>; // entidade → ano → último número emitido

/** Próximo número: maior entre o do entidades.json e o já emitido neste aparelho, + 1. Zera na virada do ano. */
export function proximoNumero(e: Entidade, ano: number): number {
  const doJson = e.ultimoNumeroOficio?.ano === ano ? e.ultimoNumeroOficio.numero : 0;
  const local = ler<Mapa>('numeracao', {})[e.id]?.[String(ano)] ?? 0;
  return Math.max(doJson, local) + 1;
}

/** Registra que o número foi usado (chamado quando o arquivo é baixado ou compartilhado). */
export function registrarEmissao(e: Entidade, ano: number, numero: number): void {
  const mapa = ler<Mapa>('numeracao', {});
  const atual = mapa[e.id]?.[String(ano)] ?? 0;
  mapa[e.id] = { ...(mapa[e.id] ?? {}), [String(ano)]: Math.max(atual, numero) };
  gravar('numeracao', mapa);
}
