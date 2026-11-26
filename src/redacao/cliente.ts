import { ler } from '../dados/armazenamento';
import type { ModoIA, Redacao } from '../tipos';
import { redigirLocal, type ContextoRedacao } from './redatorLocal';

const DO_BUILD = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

/**
 * URL do Worker: a definida no modo técnico deste celular ou a variável de build VITE_API_URL.
 * Vazia ⇒ modo sem IA.
 */
export const apiUrl = (): string => (ler<string>('api', '') || DO_BUILD).trim().replace(/\/+$/, '');
export const temIA = () => Boolean(apiUrl()) && navigator.onLine !== false;

async function comTempo(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** Redige pelo Worker; se não houver Worker, internet ou cota, usa o redator local. */
export async function redigir(modo: ModoIA, relato: string, contexto: ContextoRedacao): Promise<Redacao> {
  if (!temIA()) return redigirLocal(modo, relato, contexto);
  try {
    const r = await comTempo(`${apiUrl()}/redigir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modo, relato: relato.slice(0, 4000), contexto }),
    }, 45_000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as Omit<Redacao, 'origem'>;
    if (!Array.isArray(j.paragrafos) || !j.paragrafos.length) throw new Error('resposta vazia');
    return { ...j, avisos: j.avisos ?? [], origem: 'ia' };
  } catch {
    return redigirLocal(modo, relato, contexto);
  }
}

/** Transcreve áudio pelo Whisper no Worker. */
export async function transcrever(audio: Blob): Promise<string> {
  const r = await comTempo(`${apiUrl()}/transcrever`, {
    method: 'POST',
    headers: { 'Content-Type': audio.type || 'audio/webm' },
    body: audio,
  }, 60_000);
  if (!r.ok) throw new Error(r.status === 429 ? 'cota' : `HTTP ${r.status}`);
  const j = (await r.json()) as { texto?: string };
  return (j.texto ?? '').trim();
}

export async function saudeIA(): Promise<boolean> {
  if (!apiUrl()) return false;
  try {
    const r = await comTempo(`${apiUrl()}/saude`, {}, 8000);
    return r.ok;
  } catch {
    return false;
  }
}
