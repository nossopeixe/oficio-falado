import type { Page } from '@playwright/test';

/**
 * Substitui o reconhecimento de voz e a fala do navegador por versões simuladas:
 * cada vez que o app liga o microfone, a próxima frase de window.__falas é "ouvida".
 * Tudo o que o app fala fica em window.__falado.
 */
export async function simularVoz(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & { __falas: string[]; __falado: string[] };
    w.__falas = [];
    w.__falado = [];
    class ReconhecimentoFalso {
      lang = 'pt-BR'; interimResults = true; continuous = false; maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      private parado = false;
      private pendente: string | undefined;
      private emitir() {
        const frase = this.pendente;
        this.pendente = undefined;
        if (frase === undefined) return false;
        const r = [{ transcript: frase }] as unknown as { isFinal: boolean; 0: { transcript: string } };
        (r as { isFinal: boolean }).isFinal = true;
        this.onresult?.({ resultIndex: 0, results: [r] });
        return true;
      }
      start() {
        this.pendente = w.__falas.shift();
        const tinha = this.pendente !== undefined;
        setTimeout(() => {
          if (this.parado) return;
          if (!tinha) { this.onerror?.({ error: 'no-speech' }); this.onend?.(); return; }
          this.emitir();
          if (!this.continuous) this.onend?.();
        }, 60);
      }
      // Como no Chrome: ao parar, entrega o que já foi ouvido e depois encerra.
      stop() { if (!this.parado) { this.parado = true; setTimeout(() => { this.emitir(); this.onend?.(); }, 20); } }
      abort() { this.stop(); }
    }
    w.SpeechRecognition = ReconhecimentoFalso;
    w.webkitSpeechRecognition = ReconhecimentoFalso;
    const sintese = {
      speak(u: { text: string; onend?: () => void }) { w.__falado.push(u.text); setTimeout(() => u.onend?.(), 5); },
      cancel() {}, pause() {}, resume() {},
      getVoices: () => [],
      addEventListener() {}, removeEventListener() {},
      speaking: false, pending: false,
    };
    Object.defineProperty(window, 'speechSynthesis', { value: sintese, configurable: true });
  });
}

export const dizer = (page: Page, ...falas: string[]) =>
  page.evaluate((f) => { (window as unknown as { __falas: string[] }).__falas.push(...f); }, falas);

export const falado = (page: Page) => page.evaluate(() => (window as unknown as { __falado: string[] }).__falado.join(' | '));
