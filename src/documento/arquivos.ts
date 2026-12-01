import { semAcento } from '../normalizar/texto';

const limpo = (s: string) => semAcento(s).replace(/[^A-Za-z0-9]+/g, '');

const CURTO: Record<string, string> = { petrobras_gt: 'Petrobras', contadora_ago: 'Contabilidade' };

/** "Oficio_COOPACAF_Petrobras_2026-11-26" (sem acento, sem espaço). */
export function nomeArquivo(o: { data: string; sigla: string; modeloId: string; destinatario?: string }): string {
  const destino = CURTO[o.modeloId] ?? limpo((o.destinatario ?? '').split(/\s+/).slice(0, 2).join(' '));
  return `Oficio_${limpo(o.sigla)}_${destino || 'Pedido'}_${o.data}`;
}

export function baixar(blob: Blob, nome: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type ResultadoEnvio = 'compartilhado' | 'baixado' | 'cancelado';

/** Compartilhar (WhatsApp etc.) pela Web Share API; sem suporte, baixa o arquivo. */
export async function compartilhar(blob: Blob, nome: string, titulo: string): Promise<ResultadoEnvio> {
  const arquivo = new File([blob], nome, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [arquivo] })) {
    try {
      await nav.share({ files: [arquivo], title: titulo });
      return 'compartilhado';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelado';
    }
  }
  baixar(blob, nome);
  return 'baixado';
}
