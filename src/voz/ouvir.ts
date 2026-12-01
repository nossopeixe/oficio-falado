// Escuta (STT). PROMPT_MESTRE, seção 6.2.
// Dois motores: Web Speech API (palavras ao vivo) e Whisper no Worker (gravação + envio).
//
// Como a fala termina (qualquer um destes):
//  1. a pessoa diz "terminei", "finalizei", "acabei", "é só isso"… (o comando é tirado do texto);
//  2. a pessoa toca no botão "Terminei" (ou no microfone);
//  3. silêncio depois de ter falado (curto: 3,5 s; longo: 12 s) ou tempo máximo (curto: 40 s; longo: 3 min);
//  4. em respostas de sim/não e números, assim que a resposta é reconhecida (opção pararSe).
// Se o navegador não confirmar o fim em 1,5 s, o app encerra sozinho com o que já ouviu.
import { apiUrl, transcrever } from '../redacao/cliente';
import { juntarResultados, semComandoFim, temComandoFim } from './comandos';
import { pararFala, preferenciasVoz } from './falar';

export type ModoEscuta = 'curto' | 'longo';
export type Motor = 'webspeech' | 'whisper' | 'teclado';

export interface OpcoesEscuta {
  modo: ModoEscuta;
  aoParcial?: (texto: string) => void;
  aoVolume?: (nivel: number) => void; // 0..1 (só no Whisper)
  aoFim: (texto: string) => void;
  aoErro: (codigo: string) => void;
  /** Encerra assim que o texto parcial já responde à pergunta (ex.: "sim", "três"). */
  pararSe?: (texto: string) => boolean;
}

export interface Escuta {
  motor: Motor;
  parar: () => void; // "Terminei"
  cancelar: () => void;
}

type Resultado = { isFinal: boolean; 0: { transcript: string } };
type Reconhecedor = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Resultado> }) => void) | null;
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

export const TEMPOS = {
  silencio: { curto: 3500, longo: 12000 },
  maximo: { curto: 40_000, longo: 3 * 60_000 },
  confirmarFim: 1500, // espera pelo onend do navegador depois de pedir para parar
  comandoParcial: 700, // "terminei" ainda não confirmado pelo navegador: espera um pouco antes de encerrar
};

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
  let anteriores = ''; // texto já fechado de sessões anteriores (o Android encerra e reabrimos)
  let sessao = '';
  let parcial = '';
  let encerrando = false;
  let cancelado = false;
  let concluido = false;
  let falou = false;
  let rec: Reconhecedor | null = null;
  const timers = new Set<number>();
  let silencio: number | undefined;
  let comando: number | undefined;

  const agendar = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const limparTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
  const textoAtual = () => [anteriores, sessao, parcial].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

  const concluir = () => {
    if (concluido || cancelado) return;
    concluido = true;
    limparTimers();
    const texto = semComandoFim(textoAtual());
    if (texto) op.aoFim(texto);
    else op.aoErro('no-speech');
  };

  /** Pede ao navegador para parar e garante o fim mesmo se ele não responder. */
  const encerrar = () => {
    if (encerrando) return;
    encerrando = true;
    try { rec?.stop(); } catch { /* já parado */ }
    agendar(() => { try { rec?.abort(); } catch { /* já parado */ } concluir(); }, TEMPOS.confirmarFim);
  };

  const reiniciarSilencio = () => {
    if (silencio) { clearTimeout(silencio); timers.delete(silencio); }
    if (falou) silencio = agendar(encerrar, TEMPOS.silencio[op.modo]);
  };

  const iniciar = () => {
    const r = new Ctor();
    rec = r;
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.maxAlternatives = 1;
    // Sempre contínuo: o fim automático do navegador corta quem fala devagar ou faz pausas.
    r.continuous = true;
    r.onresult = (e) => {
      const finais: string[] = [];
      parcial = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finais.push(res[0].transcript);
        else parcial += ` ${res[0].transcript}`;
      }
      sessao = juntarResultados(finais);
      parcial = parcial.trim();
      const texto = textoAtual();
      if (!texto) return;
      falou = true;
      op.aoParcial?.(semComandoFim(texto));
      reiniciarSilencio();
      if (op.pararSe?.(texto)) { encerrar(); return; }
      if (comando) { clearTimeout(comando); timers.delete(comando); comando = undefined; }
      if (temComandoFim(texto)) {
        // Comando já confirmado (resultado final): encerra na hora; se ainda é parcial, espera um instante.
        if (!parcial) encerrar();
        else comando = agendar(() => { if (temComandoFim(textoAtual())) encerrar(); }, TEMPOS.comandoParcial);
      }
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return; // pausa: o onend reabre
      if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network'].includes(e.error)) {
        encerrando = true;
        limparTimers();
        if (!cancelado && !concluido) {
          concluido = true;
          // Se já tinha ouvido algo, aproveita o texto em vez de jogar fora.
          const texto = semComandoFim(textoAtual());
          if (texto) op.aoFim(texto); else op.aoErro(e.error);
        }
      }
    };
    r.onend = () => {
      if (cancelado || concluido) return;
      if (!encerrando) {
        // O navegador encerrou sozinho (pausa longa no Android): guarda o texto e reabre.
        anteriores = [anteriores, sessao, parcial].filter(Boolean).join(' ').trim();
        sessao = '';
        parcial = '';
        try { iniciar(); return; } catch { /* não reabriu: conclui com o que tem */ }
      }
      concluir();
    };
    r.start();
  };

  try {
    iniciar();
  } catch {
    setTimeout(() => op.aoErro('padrao'), 0);
  }
  agendar(encerrar, TEMPOS.maximo[op.modo]);

  return {
    motor: 'webspeech',
    parar: encerrar,
    cancelar: () => {
      cancelado = true;
      encerrando = true;
      limparTimers();
      try { rec?.abort(); } catch { /* já parado */ }
    },
  };
}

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
        const texto = semComandoFim(await transcrever(audio)); // tira "terminei" dito no fim
        if (texto) op.aoFim(texto); else op.aoErro('no-speech');
      } catch (e) {
        op.aoErro((e as Error).message === 'cota' ? 'cota' : navigator.onLine === false ? 'network' : 'padrao');
      }
    };
    gravador.start(1000);

    // Volume (para a pessoa ver que está sendo ouvida) e fim automático por silêncio.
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
        if (falou && agora - silencioDesde > TEMPOS.silencio[op.modo]) { parar(); return; }
        requestAnimationFrame(medir);
      };
      requestAnimationFrame(medir);
    } catch { /* sem Web Audio: segue sem medidor */ }

    timers.push(window.setTimeout(parar, TEMPOS.maximo[op.modo]));
  })();

  return {
    motor: 'whisper',
    parar,
    cancelar: () => { cancelado = true; parar(); },
  };
}
