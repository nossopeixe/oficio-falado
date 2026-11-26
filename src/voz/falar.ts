// Fala do aplicativo (TTS). PROMPT_MESTRE, seção 6.1.
import { ler } from '../dados/armazenamento';

export interface PreferenciasVoz {
  vozURI?: string;
  velocidade: number;
  motorEscuta: 'auto' | 'webspeech' | 'whisper' | 'teclado';
}

export const preferenciasVoz = (): PreferenciasVoz => ({ velocidade: 0.9, motorEscuta: 'auto', ...ler<Partial<PreferenciasVoz>>('voz', {}) });

const PREFERIDAS = ['google português do brasil', 'luciana', 'francisca', 'thalita', 'maria', 'português (brasil)'];

const sintese = () => (typeof window !== 'undefined' ? window.speechSynthesis : undefined);
export const temFala = () => Boolean(sintese());

export function vozesPtBr(): SpeechSynthesisVoice[] {
  return (sintese()?.getVoices() ?? []).filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('pt-br'));
}

function escolherVoz(): SpeechSynthesisVoice | undefined {
  const vozes = vozesPtBr();
  const pref = preferenciasVoz().vozURI;
  if (pref) {
    const v = vozes.find((x) => x.voiceURI === pref);
    if (v) return v;
  }
  for (const nome of PREFERIDAS) {
    const v = vozes.find((x) => x.name.toLowerCase().includes(nome));
    if (v) return v;
  }
  return vozes[0] ?? (sintese()?.getVoices() ?? []).find((v) => v.lang.toLowerCase().startsWith('pt'));
}

// As vozes chegam de forma assíncrona no Chrome.
let vozesProntas: Promise<void> | null = null;
function esperarVozes(): Promise<void> {
  const s = sintese();
  if (!s) return Promise.resolve();
  vozesProntas ??= new Promise((resolve) => {
    if (s.getVoices().length) return resolve();
    const fim = () => resolve();
    s.addEventListener?.('voiceschanged', fim, { once: true });
    setTimeout(fim, 1500);
  });
  return vozesProntas;
}

const ORDINAIS_F = ['', 'primeira', 'segunda', 'terceira', 'quarta', 'quinta', 'sexta'];

/** Ajusta o texto escrito para ser lido em voz alta corretamente. */
export function paraFala(texto: string): string {
  return texto
    .replace(/(?<![\p{L}\p{N}])n[º°]\s*/giu, 'número ')
    .replace(/A\/C:?/g, 'aos cuidados de')
    .replace(/\b(\d+)\/(\d{4})\b/g, '$1 de $2')
    .replace(/(?<!\p{N})([1-6])ª/gu, (_, n: string) => ORDINAIS_F[Number(n)])
    .replace(/(?<!\p{N})1º/gu, 'primeiro')
    .replace(/\bCOOPACAF\b/g, 'Coopacáfi')
    .replace(/\bPEA\b/g, 'Pêa')
    .replace(/\bGT\b/g, 'gê tê')
    .replace(/\bLTDA\.?/g, 'limitada')
    .replace(/\bS\.A\./g, 'S A')
    .replace(/\(as\)|\(a\)|\(os\)/g, '')
    .replace(/CNPJ:?\s*[\d./-]+/g, '')
    .replace(/CEP\s*[\d.-]+/g, '')
    .replace(/\s+–\s+/g, ', ')
    .replace(/&/g, ' e ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Divide em frases curtas (o Chrome corta falas longas). */
export function frases(texto: string): string[] {
  return texto
    .split(/(?<=[.!?:;])\s+|\n+/)
    .flatMap((f) => (f.length > 220 ? f.split(/(?<=,)\s+/) : [f]))
    .map((f) => f.trim())
    .filter(Boolean);
}

let geracao = 0;

export function pararFala(): void {
  geracao++;
  sintese()?.cancel();
}

/**
 * Fala o texto, frase a frase. Resolve quando termina ou é interrompido.
 * `aoFalarFrase(i)` avisa qual frase está sendo lida (para destacar na tela).
 */
export async function falar(texto: string, aoFalarFrase?: (i: number) => void): Promise<void> {
  const s = sintese();
  pararFala();
  const minha = geracao;
  if (!s || !texto.trim()) return;
  await esperarVozes();
  const voz = escolherVoz();
  const { velocidade } = preferenciasVoz();
  const lista = frases(texto);
  for (let i = 0; i < lista.length; i++) {
    if (minha !== geracao) return;
    aoFalarFrase?.(i);
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(paraFala(lista[i]));
      u.lang = 'pt-BR';
      u.rate = velocidade;
      if (voz) u.voice = voz;
      // Alguns Androids não disparam onend: limite de segurança proporcional ao tamanho.
      const limite = setTimeout(resolve, 2500 + lista[i].length * 110);
      u.onend = u.onerror = () => { clearTimeout(limite); resolve(); };
      s.speak(u);
    });
  }
  if (minha === geracao) aoFalarFrase?.(-1);
}

/** Chamar dentro de um toque do usuário: libera o áudio no iOS/Android. */
export function desbloquearAudio(): void {
  const s = sintese();
  if (!s) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  s.speak(u);
}
