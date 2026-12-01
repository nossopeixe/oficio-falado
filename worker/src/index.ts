// Ofício Falado — API (Cloudflare Worker). PROMPT_MESTRE, seção 9.
// GET /saude · POST /transcrever (áudio → texto, Whisper) · POST /redigir (fala → texto de ofício)
// Regra: nunca registrar o conteúdo (áudio, relato, resposta). Logs só com status e tempo.
import { DICA_WHISPER, ESQUEMA_JSON, PROMPT_SISTEMA, mensagemUsuario, type Contexto, type Modo } from './prompts';
import { avisosDeEstrutura, extrairJson, numerosInventados, removerNumeros, validarRedacao, type Redacao } from './validar';

interface Limitador { limit: (o: { key: string }) => Promise<{ success: boolean }> }
interface Ai { run: (modelo: string, entrada: Record<string, unknown>) => Promise<unknown> }

export interface Env {
  AI: Ai;
  ALLOWED_ORIGIN: string;
  GROQ_API_KEY?: string;
  /** Voz neural opcional (ex.: "xai/grok-tts"). Vazio = desligada; o app usa a voz do aparelho. */
  TTS_MODELO?: string;
  TTS_VOZ?: string;
  LIMITE_TRANSCRICAO?: Limitador;
  LIMITE_REDACAO?: Limitador;
  LIMITE_FALA?: Limitador;
}

export const MAX_AUDIO = 3 * 1024 * 1024;
export const MAX_RELATO = 4000;
const MODELO_TEXTO = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const MODELO_VOZ = '@cf/openai/whisper-large-v3-turbo';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELO = 'openai/gpt-oss-120b';

function cabecalhosCors(origem: string | null, env: Env): Record<string, string> {
  const permitidas = env.ALLOWED_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
  const ok = origem && permitidas.includes(origem);
  return {
    ...(ok ? { 'Access-Control-Allow-Origin': origem } : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (corpo: unknown, status: number, cors: Record<string, string>) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors } });

function base64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const ehCota = (e: unknown) => /quota|limit|neuron|429|capacity/i.test(String((e as Error)?.message ?? e));

async function limitar(l: Limitador | undefined, req: Request): Promise<boolean> {
  if (!l) return true;
  const ip = req.headers.get('CF-Connecting-IP') ?? 'anonimo';
  return (await l.limit({ key: ip })).success;
}

// ——— Transcrição ———
export async function transcrever(req: Request, env: Env): Promise<{ status: number; corpo: unknown }> {
  const tamanho = Number(req.headers.get('Content-Length') ?? 0);
  if (tamanho > MAX_AUDIO) return { status: 413, corpo: { erro: 'audio-grande' } };
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength > MAX_AUDIO) return { status: 413, corpo: { erro: 'audio-grande' } };
  if (bytes.byteLength < 1000) return { status: 400, corpo: { erro: 'audio-vazio' } };
  try {
    const r = (await env.AI.run(MODELO_VOZ, { audio: base64(bytes), language: 'pt', vad_filter: true, initial_prompt: DICA_WHISPER })) as { text?: string };
    return { status: 200, corpo: { texto: (r?.text ?? '').trim() } };
  } catch (e) {
    return ehCota(e) ? { status: 429, corpo: { erro: 'cota' } } : { status: 502, corpo: { erro: 'transcricao' } };
  }
}

// ——— Voz neural (opcional) ———
export const MAX_FALA = 400;

async function resumoHex(texto: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function tipoAudio(b: Uint8Array): string {
  const ini = String.fromCharCode(...b.subarray(0, 4));
  if (ini === 'RIFF') return 'audio/wav';
  if (ini === 'OggS') return 'audio/ogg';
  return 'audio/mpeg';
}

/** Os modelos de voz devolvem o áudio de jeitos diferentes: bytes, fluxo, base64 ou um link. */
async function bytesDoAudio(r: unknown): Promise<Uint8Array> {
  if (r instanceof Uint8Array) return r;
  if (r instanceof ArrayBuffer) return new Uint8Array(r);
  if (r instanceof ReadableStream || r instanceof Response) return new Uint8Array(await new Response(r instanceof Response ? r.body : r).arrayBuffer());
  const o = r as { audio?: unknown; result?: { audio?: unknown } } | null;
  const audio = o?.audio ?? o?.result?.audio;
  if (typeof audio === 'string') {
    if (/^https?:\/\//.test(audio)) {
      const resp = await fetch(audio);
      if (!resp.ok) throw new Error(`audio ${resp.status}`);
      return new Uint8Array(await resp.arrayBuffer());
    }
    const bin = atob(audio.replace(/^data:[^,]+,/, ''));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  }
  if (audio) return bytesDoAudio(audio);
  throw new Error('formato de áudio desconhecido');
}

/** Texto → áudio, com cache: a mesma frase só é gerada (e cobrada) uma vez. */
export async function falarNeural(corpo: unknown, env: Env, cors: Record<string, string>): Promise<Response> {
  if (!env.TTS_MODELO) return json({ erro: 'tts-desligado' }, 404, cors);
  const texto = String((corpo as { texto?: string })?.texto ?? '').replace(/\s+/g, ' ').trim();
  if (!texto) return json({ erro: 'texto-vazio' }, 400, cors);
  if (texto.length > MAX_FALA) return json({ erro: 'texto-grande' }, 413, cors);

  const chaveCache = new Request(`https://cache.oficio-falado/tts/${encodeURIComponent(env.TTS_MODELO)}/${encodeURIComponent(env.TTS_VOZ ?? '')}/${await resumoHex(texto)}`);
  const cache = typeof caches !== 'undefined' ? (caches as unknown as { default: Cache }).default : null;
  const guardado = await cache?.match(chaveCache);
  if (guardado) {
    const r = new Response(guardado.body, guardado);
    Object.entries(cors).forEach(([k, v]) => r.headers.set(k, v));
    return r;
  }
  try {
    const voz = env.TTS_VOZ ? { voice: env.TTS_VOZ, voice_id: env.TTS_VOZ } : {};
    const bytes = await bytesDoAudio(await env.AI.run(env.TTS_MODELO, { text: texto, language: 'pt-BR', ...voz }));
    if (bytes.byteLength < 100) throw new Error('áudio vazio');
    const resposta = new Response(new Uint8Array(bytes) as unknown as BodyInit, {
      headers: { 'Content-Type': tipoAudio(bytes), 'Cache-Control': 'public, max-age=2592000', ...cors },
    });
    await cache?.put(chaveCache, resposta.clone());
    return resposta;
  } catch (e) {
    return ehCota(e) ? json({ erro: 'cota' }, 429, cors) : json({ erro: 'tts' }, 502, cors);
  }
}

// ——— Redação ———
type Mensagem = { role: 'system' | 'user' | 'assistant'; content: string };

async function perguntarIA(env: Env, mensagens: Mensagem[]): Promise<unknown> {
  try {
    const r = (await env.AI.run(MODELO_TEXTO, {
      messages: mensagens, temperature: 0.2, max_tokens: 1200,
      response_format: { type: 'json_schema', json_schema: ESQUEMA_JSON },
    })) as { response?: unknown };
    return extrairJson(r?.response);
  } catch (e) {
    if (ehCota(e) && !env.GROQ_API_KEY) throw e;
    // Modelo sem modo JSON, resposta inválida ou cota: tenta sem esquema e, se houver chave, no Groq.
    if (!ehCota(e)) {
      try {
        const r = (await env.AI.run(MODELO_TEXTO, { messages: mensagens, temperature: 0.2, max_tokens: 1200 })) as { response?: unknown };
        return extrairJson(r?.response);
      } catch (e2) {
        if (!env.GROQ_API_KEY) throw e2;
      }
    }
    return perguntarGroq(env, mensagens);
  }
}

async function perguntarGroq(env: Env, mensagens: Mensagem[]): Promise<unknown> {
  const r = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: GROQ_MODELO, messages: mensagens, temperature: 0.2, max_tokens: 1200, response_format: { type: 'json_object' } }),
  });
  if (!r.ok) throw new Error(`groq ${r.status}`);
  const j = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return extrairJson(j.choices?.[0]?.message?.content);
}

export async function redigir(corpo: unknown, env: Env): Promise<{ status: number; corpo: unknown }> {
  const c = corpo as { modo?: Modo; relato?: string; contexto?: Contexto };
  if (!c || (c.modo !== 'complemento' && c.modo !== 'oficioCompleto')) return { status: 400, corpo: { erro: 'modo' } };
  const relato = String(c.relato ?? '').trim();
  if (!relato) return { status: 400, corpo: { erro: 'relato-vazio' } };
  if (relato.length > MAX_RELATO) return { status: 413, corpo: { erro: 'relato-grande' } };
  const ctx = c.contexto;
  if (!ctx?.entidade_nome || !ctx.entidade_sigla) return { status: 400, corpo: { erro: 'contexto' } };

  const mensagens: Mensagem[] = [
    { role: 'system', content: PROMPT_SISTEMA },
    { role: 'user', content: mensagemUsuario(c.modo, relato, ctx) },
  ];
  try {
    let r: Redacao;
    try {
      r = validarRedacao(await perguntarIA(env, mensagens), c.modo);
    } catch (e) {
      if (ehCota(e)) throw e;
      // Uma nova tentativa, dizendo o que estava errado.
      mensagens.push({ role: 'user', content: `A resposta anterior foi recusada (${(e as Error).message}). Responda de novo, só com o JSON pedido, seguindo todas as regras.` });
      r = validarRedacao(await perguntarIA(env, mensagens), c.modo);
    }

    let inventados = numerosInventados(r, relato, ctx);
    if (inventados.length) {
      mensagens.push({ role: 'assistant', content: JSON.stringify(r) });
      mensagens.push({ role: 'user', content: `Remova os números ${inventados.join(', ')}, que não foram ditos na fala. Não invente nenhum número. Responda só com o JSON.` });
      try {
        r = validarRedacao(await perguntarIA(env, mensagens), c.modo);
      } catch { /* mantém a anterior e remove abaixo */ }
      inventados = numerosInventados(r, relato, ctx);
      if (inventados.length) r = removerNumeros(r, inventados);
      if (!r.paragrafos.length) return { status: 502, corpo: { erro: 'redacao' } };
    }
    r.avisos = [...r.avisos, ...avisosDeEstrutura(r, c.modo, ctx)];
    return { status: 200, corpo: r };
  } catch (e) {
    return ehCota(e) ? { status: 429, corpo: { erro: 'cota' } } : { status: 502, corpo: { erro: 'redacao' } };
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const inicio = Date.now();
    const url = new URL(req.url);
    const origem = req.headers.get('Origin');
    const cors = cabecalhosCors(origem, env);
    let status = 500;
    try {
      if (req.method === 'OPTIONS') { status = 204; return new Response(null, { status, headers: cors }); }
      if (origem && !cors['Access-Control-Allow-Origin']) { status = 403; return json({ erro: 'origem' }, status, cors); }

      if (req.method === 'GET' && url.pathname === '/saude') { status = 200; return json({ ok: true, tts: Boolean(env.TTS_MODELO) }, status, cors); }

      if (req.method === 'POST' && url.pathname === '/falar') {
        if (!(await limitar(env.LIMITE_FALA, req))) { status = 429; return json({ erro: 'limite' }, status, cors); }
        let corpo: unknown;
        try { corpo = await req.json(); } catch { status = 400; return json({ erro: 'json' }, status, cors); }
        const r = await falarNeural(corpo, env, cors);
        status = r.status;
        return r;
      }

      if (req.method === 'POST' && url.pathname === '/transcrever') {
        if (!(await limitar(env.LIMITE_TRANSCRICAO, req))) { status = 429; return json({ erro: 'limite' }, status, cors); }
        const r = await transcrever(req, env);
        status = r.status;
        return json(r.corpo, status, cors);
      }

      if (req.method === 'POST' && url.pathname === '/redigir') {
        if (!(await limitar(env.LIMITE_REDACAO, req))) { status = 429; return json({ erro: 'limite' }, status, cors); }
        let corpo: unknown;
        try { corpo = await req.json(); } catch { status = 400; return json({ erro: 'json' }, status, cors); }
        const r = await redigir(corpo, env);
        status = r.status;
        return json(r.corpo, status, cors);
      }

      status = 404;
      return json({ erro: 'rota' }, status, cors);
    } finally {
      console.log(JSON.stringify({ rota: url.pathname, metodo: req.method, status, ms: Date.now() - inicio }));
    }
  },
};
