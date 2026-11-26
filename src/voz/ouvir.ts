// Escuta (STT). PROMPT_MESTRE, seção 6.2.
// Dois motores: Web Speech API (palavras ao vivo) e Whisper no Worker (gravação + envio).
import { apiUrl, transcrever } from '../redacao/cliente';
import { pararFala, preferenciasVoz } from './falar';

export type ModoEscuta = 'curto' | 'longo';
export type Motor = 'webspeech' | 'whisper' | 'teclado';

export interface OpcoesEscuta {
  modo: ModoEscuta;
  aoParcial?: (texto: string) => void;
  aoVolume?: (nivel: number) => void; // 0..1 (só no Whisper)
  aoFim: (texto: string) => void;
  aoErro: (mensagem: string) => void;
}

export interface Escuta {
  motor: Motor;
  parar: () => void; // "Terminei"
  cancelar: () => void;
}

type Reconhecedor = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function construtorWebSpeech(): (new () => Reconhecedor) | null {
  const w = globalThis as unknown as { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const temWebSpeech = () => construtorWebSpeech() !== null;
export const temGravacao = () => typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
export const temWhisper = () => Boolean(apiUrl()) && temGravacao();

/** Qual motor usar (respeita a escolha do modo técnico). */
export function escolherMotor(modo: ModoEscuta): Motor {
  const pref = preferenciasVoz().motorEscuta;
  if (pref === 'teclado') return 'teclado';
  if (pref === 'webspeech' && temWebSpeech()) return 'webspeech';
  if (pref === 'whisper' && temWhisper()) return 'whisper';
  if (modo === 'longo' && temWhisper()) return 'whisper';
  if (temWebSpeech()) return 'webspeech';
  if (temWhisper()) return 'whisper';
  return 'teclado';
}

const MENSAGENS: Record<string, string> = {
  'no-speech': 'Não consegui ouvir. Fale mais perto do celular e tente de novo.',
  'audio-capture': 'Não achei o microfone do celular. Tente de novo ou use o teclado.',
  'not-allowed': 'O microfone está bloqueado. Toque no cadeado ao lado do endereço do site e permita o microfone.',
  'service-not-allowed': 'O microfone está bloqueado neste navegador. Use o microfone do teclado.',
  network: 'Sem internet o microfone do aplicativo não funciona. Use o microfone do teclado.',
  cota: 'O serviço de voz está cheio hoje. Use o microfone do teclado.',
  padrao: 'Não deu certo agora. Tente de novo ou use o teclado.',
};
export const mensagemErro = (codigo: string) => MENSAGENS[codigo] ?? MENSAGENS.padrao;

export function ouvir(opcoes: OpcoesEscuta): Escuta {
  pararFala(); // nunca transcrever a própria voz do app
  // Cada escuta termina uma única vez (fim OU erro).
  let finalizado = false;
  const op: OpcoesEscuta = {
    ...opcoes,
    aoFim: (t) => { if (!finalizado) { finalizado = true; opcoes.aoFim(t); } },
    aoErro: (c) => { if (!finalizado) { finalizado = true; opcoes.aoErro(c); } },
  };
  const motor = escolherMotor(op.modo);
  if (motor === 'webspeech') return ouvirWebSpeech(op);
  if (motor === 'whisper') return ouvirWhisper(op);
  setTimeout(() => op.aoErro('teclado'), 0);
  return { motor, parar: () => undefined, cancelar: () => undefined };
}

function ouvirWebSpeech(op: OpcoesEscuta): Escuta {
  const Ctor = construtorWebSpeech()!;
  let finais = '';
  let parcial = '';
  let encerrado = false;
  let cancelado = false;
  let rec: Reconhecedor;

  const iniciar = () => {
    rec = new Ctor();
    rec.lang = 'pt-BR';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = op.modo === 'longo';
    rec.onresult = (e) => {
      parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finais = `${finais} ${r[0].transcript}`.trim();
        else parcial += r[0].transcript;
      }
      op.aoParcial?.(`${finais} ${parcial}`.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' && op.modo === 'longo') return; // pausa longa: o onend reinicia
      if (e.error === 'aborted') return;
      encerrado = true;
      if (!cancelado) op.aoErro(e.error);
    };
    rec.onend = () => {
      // No modo longo o Android encerra sozinho após pausas: reinicia até a pessoa tocar "Terminei".
      if (!encerrado && op.modo === 'longo') {
        try { iniciar(); return; } catch { /* segue para o fim */ }
      }
      if (cancelado) return;
      encerrado = true;
      const texto = `${finais} ${parcial}`.trim();
      // Sem texto: avisa (o embrulho em ouvir() garante uma única chamada, mesmo se o onerror já avisou).
      if (texto) op.aoFim(texto);
      else op.aoErro('no-speech');
    };
    rec.start();
  };

  try {
    iniciar();
  } catch {
    setTimeout(() => op.aoErro('padrao'), 0);
  }
  return {
    motor: 'webspeech',
    parar: () => { encerrado = true; try { rec.stop(); } catch { /* já parou */ } },
    cancelar: () => { cancelado = true; encerrado = true; try { rec.abort(); } catch { /* já parou */ } },
  };
}

const MAX_LONGO_MS = 3 * 60 * 1000;
const MAX_CURTO_MS = 20 * 1000;

function tipoGravacao(): string | undefined {
  const opcoes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return opcoes.find((t) => MediaRecorder.isTypeSupported?.(t));
}

function ouvirWhisper(op: OpcoesEscuta): Escuta {
  let gravador: MediaRecorder | null = null;
  let fluxo: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let cancelado = false;
  let parado = false;
  const pedacos: Blob[] = [];
  const timers: number[] = [];

  const limpar = () => {
    timers.forEach(clearTimeout);
    fluxo?.getTracks().forEach((t) => t.stop());
    ctx?.close().catch(() => undefined);
  };

  const parar = () => {
    if (parado) return;
    parado = true;
    if (gravador && gravador.state !== 'inactive') gravador.stop();
    else limpar();
  };

  (async () => {
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      op.aoErro((e as DOMException).name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture');
      return;
    }
    if (cancelado) { limpar(); return; }
    const tipo = tipoGravacao();
    gravador = new MediaRecorder(fluxo, tipo ? { mimeType: tipo, audioBitsPerSecond: 32000 } : undefined);
    gravador.ondataavailable = (e) => { if (e.data.size) pedacos.push(e.data); };
    gravador.onstop = async () => {
      limpar();
      if (cancelado) return;
      const audio = new Blob(pedacos, { type: gravador?.mimeType || tipo || 'audio/webm' });
      if (audio.size < 2000) { op.aoErro('no-speech'); return; }
      op.aoParcial?.('…');
      try {
        const texto = await transcrever(audio);
        if (texto) op.aoFim(texto); else op.aoErro('no-speech');
      } catch (e) {
        op.aoErro((e as Error).message === 'cota' ? 'cota' : navigator.onLine === false ? 'network' : 'padrao');
      }
    };
    gravador.start(1000);

    // Volume (para a pessoa ver que está sendo ouvida) e fim automático por silêncio no modo curto.
    try {
      ctx = new AudioContext();
      const analisador = ctx.createAnalyser();
      analisador.fftSize = 512;
      ctx.createMediaStreamSource(fluxo).connect(analisador);
      const dados = new Uint8Array(analisador.fftSize);
      let falou = false;
      let silencioDesde = performance.now();
      const medir = () => {
        if (parado || cancelado) return;
        analisador.getByteTimeDomainData(dados);
        let soma = 0;
        for (const v of dados) soma += ((v - 128) / 128) ** 2;
        const nivel = Math.min(1, Math.sqrt(soma / dados.length) * 4);
        op.aoVolume?.(nivel);
        const agora = performance.now();
        if (nivel > 0.12) { falou = true; silencioDesde = agora; }
        if (op.modo === 'curto' && falou && agora - silencioDesde > 2500) { parar(); return; }
        requestAnimationFrame(medir);
      };
      requestAnimationFrame(medir);
    } catch { /* sem Web Audio: segue sem medidor */ }

    timers.push(window.setTimeout(parar, op.modo === 'longo' ? MAX_LONGO_MS : MAX_CURTO_MS));
  })();

  return {
    motor: 'whisper',
    parar,
    cancelar: () => { cancelado = true; parar(); },
  };
}
