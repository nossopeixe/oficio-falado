// Fala do aplicativo (TTS). PROMPT_MESTRE, seção 6.1.
// Duas vozes: a neural do servidor (opcional, mais humana, com cache) e a do próprio aparelho (sempre disponível).
import { ler } from '../dados/armazenamento';
import { apiUrl } from '../redacao/cliente';

export interface PreferenciasVoz {
  vozURI?: string;
  velocidade: number;
  motorEscuta: 'auto' | 'webspeech' | 'whisper' | 'teclado';
  /** Usar a voz neural do servidor quando ela estiver ligada (padrão: sim). */
  vozServidor: boolean;
}

// 1,2× soa ágil sem atropelar; quem quiser mais devagar ajusta no modo técnico.
export const VELOCIDADE_PADRAO = 1.2;
export const preferenciasVoz = (): PreferenciasVoz => ({
  velocidade: VELOCIDADE_PADRAO, motorEscuta: 'auto', vozServidor: true, ...ler<Partial<PreferenciasVoz>>('voz', {}),
});

// Vozes mais naturais primeiro: neurais da Microsoft (Edge/Windows), Google (Chrome/Android), Apple aprimoradas (iPhone).
const PREFERIDAS = [
  'francisca online (natural)', 'thalita online (natural)', 'natural', 'neural',
  'google português do brasil', 'luciana (aprimorada)', 'luciana (enhanced)', 'luciana (premium)', 'premium', 'aprimorada', 'enhanced',
  'luciana', 'francisca', 'thalita', 'maria', 'português (brasil)',
];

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
const ORDINAIS_M = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono', 'décimo'];

/** Ajusta o texto escrito para ser lido em voz alta corretamente. */
export function paraFala(texto: string): string {
  return texto
    .replace(/(?<![\p{L}\p{N}])n[º°]\s*/giu, 'número ')
    .replace(/A\/C:?/g, 'aos cuidados de')
    .replace(/\b(\d+)\/(\d{4})\b/g, '$1 de $2')
    .replace(/(?<!\p{N})([1-6])ª/gu, (_, n: string) => ORDINAIS_F[Number(n)])
    .replace(/(?<!\p{N})(10|[1-9])º\s*/gu, (_, n: string) => `${ORDINAIS_M[Number(n)]} `)
    .replace(/\bCOOPACAF\b/g, 'Coopacáfi')
    // Palavras longas em maiúsculas (siglas de cooperativa, nomes de empresa) lidas como palavra, não soletradas
    .replace(/(?<!\p{L})(\p{Lu}{5,})(?!\p{L})/gu, (p: string) => p[0] + p.slice(1).toLocaleLowerCase('pt-BR'))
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

/**
 * Divide o texto em trechos para falar. Junta frases curtas (menos pausas robóticas entre elas)
 * até ~180 caracteres, porque o Chrome corta falas muito longas. Cada linha é tratada à parte.
 */
export function frases(texto: string): string[] {
  const out: string[] = [];
  for (const linha of texto.split(/\n+/)) {
    const partes = linha
      .split(/(?<=[.!?:;])\s+/)
      .flatMap((f) => (f.length > 220 ? f.split(/(?<=,)\s+/) : [f]))
      .map((f) => f.trim())
      .filter(Boolean);
    let atual = '';
    for (const f of partes) {
      if (atual && `${atual} ${f}`.length > 180) { out.push(atual); atual = f; }
      else atual = atual ? `${atual} ${f}` : f;
    }
    if (atual) out.push(atual);
  }
  return out;
}

let geracao = 0;
let audioAtual: HTMLAudioElement | null = null;

export function pararFala(): void {
  geracao++;
  sintese()?.cancel();
  audioAtual?.pause();
  audioAtual = null;
}

// ——— Voz neural do servidor (opcional) ———
let neuralLigada: boolean | null = null; // descoberto uma vez em /saude
let neuralPausadaAte = 0; // depois de uma falha, usa a voz do aparelho por 5 minutos
const cacheAudio = new Map<string, Promise<Blob>>();

export async function temVozNeural(): Promise<boolean> {
  if (!preferenciasVoz().vozServidor || !apiUrl() || navigator.onLine === false || Date.now() < neuralPausadaAte) return false;
  if (neuralLigada === null) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const r = await fetch(`${apiUrl()}/saude`, { signal: ctrl.signal });
      clearTimeout(t);
      neuralLigada = r.ok && ((await r.json()) as { tts?: boolean }).tts === true;
    } catch {
      neuralLigada = false;
    }
  }
  return neuralLigada;
}

/** Áudio de uma frase (com cache: as falas fixas do app só são baixadas uma vez por sessão). */
function buscarAudio(texto: string): Promise<Blob> {
  let p = cacheAudio.get(texto);
  if (!p) {
    p = fetch(`${apiUrl()}/falar`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, // evita a consulta CORS extra
      body: JSON.stringify({ texto }),
    }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); });
    p.catch(() => cacheAudio.delete(texto));
    cacheAudio.set(texto, p);
    if (cacheAudio.size > 80) cacheAudio.delete(cacheAudio.keys().next().value!);
  }
  return p;
}

function tocar(blob: Blob, velocidade: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    audioAtual = a;
    // A voz neural já fala em ritmo natural; a velocidade escolhida acelera na mesma proporção.
    a.playbackRate = Math.min(1.6, Math.max(0.7, velocidade / 1.1));
    (a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    const fim = () => { URL.revokeObjectURL(url); if (audioAtual === a) audioAtual = null; resolve(); };
    a.onended = fim;
    a.onpause = fim; // pararFala()
    a.onerror = () => { URL.revokeObjectURL(url); reject(new Error('áudio')); };
    a.play().catch(reject);
  });
}

/**
 * Fala o texto, frase a frase. Resolve quando termina ou é interrompido.
 * `aoFalarFrase(i)` avisa qual frase está sendo lida (para destacar na tela).
 * Usa a voz neural do servidor quando ligada; se ela falhar, continua com a voz do aparelho.
 */
export async function falar(texto: string, aoFalarFrase?: (i: number) => void): Promise<void> {
  pararFala();
  const minha = geracao;
  if (!texto.trim()) return;
  const { velocidade } = preferenciasVoz();
  const lista = frases(texto);
  let inicio = 0;

  if (await temVozNeural()) {
    try {
      const textos = lista.map(paraFala);
      for (let i = 0; i < textos.length; i++) {
        if (minha !== geracao) return;
        inicio = i;
        const audio = buscarAudio(textos[i]);
        if (i + 1 < textos.length) void buscarAudio(textos[i + 1]).catch(() => undefined); // já pede a próxima
        const blob = await audio;
        if (minha !== geracao) return;
        aoFalarFrase?.(i);
        await tocar(blob, velocidade);
      }
      if (minha === geracao) aoFalarFrase?.(-1);
      return;
    } catch {
      neuralPausadaAte = Date.now() + 5 * 60_000;
      if (minha !== geracao) return;
    }
  }

  const s = sintese();
  if (!s) return;
  await esperarVozes();
  const voz = escolherVoz();
  for (let i = inicio; i < lista.length; i++) {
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

const SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

/** Chamar dentro de um toque do usuário: libera o áudio (voz do aparelho e voz neural) no iOS/Android. */
export function desbloquearAudio(): void {
  const s = sintese();
  if (s) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    s.speak(u);
  }
  try {
    const a = new Audio(SILENCIO);
    a.muted = true;
    void a.play().catch(() => undefined);
  } catch { /* sem áudio HTML */ }
  void temVozNeural();
}
