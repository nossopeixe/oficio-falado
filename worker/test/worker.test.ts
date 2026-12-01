import { describe, expect, it, vi } from 'vitest';
import api, { MAX_AUDIO, type Env } from '../src/index';
import { extrairJson, numerosInventados, removerNumeros, validarRedacao } from '../src/validar';

const CTX = {
  entidade_artigo: 'A', entidade_nome: 'Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio', entidade_sigla: 'COOPACAF',
  municipio: 'Cabo Frio', destinatario: 'Secretaria Municipal de Pesca de Cabo Frio', ac: '', modelo_titulo: 'Outro pedido',
};
const ORIGEM = 'https://rafael.github.io';

const BOA = {
  assunto: 'Solicitação de manutenção da rampa de embarque do canal do Itajuru.',
  paragrafos: [
    'A Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio – COOPACAF, por meio de sua representação legal, vem, respeitosamente, solicitar a manutenção da rampa de embarque do canal do Itajuru.',
    'A estrutura está rachada e com acúmulo de areia, o que impede a saída das embarcações na maré baixa.',
    'Diante do exposto, solicita-se a manutenção da rampa.',
  ],
  resumo_simples: 'Vocês estão pedindo o conserto da rampa porque os barcos não conseguem sair.',
  avisos: [],
};

function envCom(respostas: unknown[]): Env & { AI: { run: ReturnType<typeof vi.fn> } } {
  const run = vi.fn();
  for (const r of respostas) {
    if (r instanceof Error) run.mockRejectedValueOnce(r);
    else run.mockResolvedValueOnce(r);
  }
  return { AI: { run }, ALLOWED_ORIGIN: `${ORIGEM},http://localhost:4173` } as never;
}

const pedido = (corpo: unknown, origem = ORIGEM) =>
  new Request('https://api.exemplo/redigir', { method: 'POST', headers: { Origin: origem, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });

const RELATO = 'a gente quer pedir pra prefeitura arrumar a rampa do canal do itajuru que tá rachada e os barco não sai na maré baixa';

describe('validação', () => {
  it('extrai JSON de texto com lixo em volta', () => {
    expect(extrairJson('Claro! ```json\n{"paragrafos":["x"]}\n``` pronto')).toEqual({ paragrafos: ['x'] });
  });
  it('recusa "Atenciosamente", chaves e excesso de parágrafos', () => {
    expect(() => validarRedacao({ ...BOA, paragrafos: ['Atenciosamente, fulano'] }, 'complemento')).toThrow(/proibido/);
    expect(() => validarRedacao({ ...BOA, paragrafos: ['texto {campo}'] }, 'complemento')).toThrow(/proibido/);
    expect(() => validarRedacao({ ...BOA, paragrafos: Array(7).fill('x') }, 'complemento')).toThrow(/limite/);
    expect(() => validarRedacao({ ...BOA, assunto: undefined }, 'oficioCompleto')).toThrow(/assunto/);
  });
  it('detecta e remove números inventados', () => {
    const r = validarRedacao({ ...BOA, paragrafos: [...BOA.paragrafos.slice(0, 2), 'O prazo é de 30 dias. Diante do exposto, solicita-se a manutenção.'] }, 'oficioCompleto');
    expect(numerosInventados(r, RELATO, CTX)).toEqual(['30']);
    const limpo = removerNumeros(r, ['30']);
    expect(limpo.paragrafos[2]).toBe('Diante do exposto, solicita-se a manutenção.');
    expect(limpo.avisos[0]).toMatch(/não foram ditos/);
  });
  it('número dito na fala é permitido', () => {
    const r = validarRedacao({ ...BOA, paragrafos: ['São 20 pescadores afetados.'] }, 'complemento');
    expect(numerosInventados(r, 'são 20 pescadores', CTX)).toEqual([]);
  });
});

describe('rotas', () => {
  it('saúde e CORS', async () => {
    const env = envCom([]);
    const r = await api.fetch(new Request('https://api.exemplo/saude', { headers: { Origin: ORIGEM } }), env);
    expect(r.status).toBe(200);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(ORIGEM);
    const opt = await api.fetch(new Request('https://api.exemplo/redigir', { method: 'OPTIONS', headers: { Origin: ORIGEM } }), env);
    expect(opt.status).toBe(204);
    const fora = await api.fetch(new Request('https://api.exemplo/saude', { headers: { Origin: 'https://outro.site' } }), env);
    expect(fora.status).toBe(403);
  });

  it('redige um ofício completo', async () => {
    const env = envCom([{ response: BOA }]);
    const r = await api.fetch(pedido({ modo: 'oficioCompleto', relato: RELATO, contexto: CTX }), env);
    expect(r.status).toBe(200);
    const j = (await r.json()) as typeof BOA;
    expect(j.paragrafos).toHaveLength(3);
    expect(j.avisos).toEqual([]);
    const entrada = env.AI.run.mock.calls[0][1] as { messages: Array<{ content: string }> };
    expect(entrada.messages[0].content).toContain('Não invente nada');
    expect(entrada.messages[1].content).toContain('FALA TRANSCRITA');
  });

  it('refaz quando a IA inventa número e, se insistir, retira o trecho', async () => {
    const inventada = { ...BOA, paragrafos: [BOA.paragrafos[0], 'O problema existe há 3 anos.', BOA.paragrafos[2]] };
    const env = envCom([{ response: inventada }, { response: inventada }]);
    const r = await api.fetch(pedido({ modo: 'oficioCompleto', relato: RELATO, contexto: CTX }), env);
    const j = (await r.json()) as typeof BOA;
    expect(env.AI.run).toHaveBeenCalledTimes(2);
    expect(j.paragrafos.join(' ')).not.toContain('3 anos');
    expect(j.avisos.join(' ')).toMatch(/não foram ditos/);
  });

  it('modelo sem modo JSON: tenta de novo sem esquema', async () => {
    const env = envCom([new Error('response_format not supported'), { response: `Aqui está: ${JSON.stringify(BOA)}` }]);
    const r = await api.fetch(pedido({ modo: 'oficioCompleto', relato: RELATO, contexto: CTX }), env);
    expect(r.status).toBe(200);
  });

  it('cota estourada devolve 429 (o app cai no redator local)', async () => {
    const env = envCom([new Error('daily neuron limit exceeded')]);
    const r = await api.fetch(pedido({ modo: 'complemento', relato: RELATO, contexto: CTX }), env);
    expect(r.status).toBe(429);
  });

  it('recusa relato vazio ou grande demais', async () => {
    const env = envCom([]);
    expect((await api.fetch(pedido({ modo: 'complemento', relato: '', contexto: CTX }), env)).status).toBe(400);
    expect((await api.fetch(pedido({ modo: 'complemento', relato: 'x'.repeat(4001), contexto: CTX }), env)).status).toBe(413);
  });

  it('transcreve áudio e recusa áudio grande', async () => {
    const env = envCom([{ text: ' quero pedir a rampa ' }]);
    const audio = new Uint8Array(5000);
    const ok = await api.fetch(new Request('https://api.exemplo/transcrever', { method: 'POST', headers: { Origin: ORIGEM, 'Content-Type': 'audio/webm' }, body: audio }), env);
    expect(await ok.json()).toEqual({ texto: 'quero pedir a rampa' });
    const args = env.AI.run.mock.calls[0][1] as { audio: string; language: string };
    expect(typeof args.audio).toBe('string'); // whisper-large-v3-turbo exige base64
    expect(args.language).toBe('pt');
    const grande = await api.fetch(new Request('https://api.exemplo/transcrever', { method: 'POST', headers: { Origin: ORIGEM }, body: new Uint8Array(MAX_AUDIO + 1) }), env);
    expect(grande.status).toBe(413);
  });

  it('respeita o limite por IP', async () => {
    const env = { ...envCom([]), LIMITE_REDACAO: { limit: async () => ({ success: false }) } };
    const r = await api.fetch(pedido({ modo: 'complemento', relato: RELATO, contexto: CTX }), env);
    expect(r.status).toBe(429);
  });
});

describe('voz neural (opcional)', () => {
  const pedidoFala = (texto: string) =>
    new Request('https://api.exemplo/falar', { method: 'POST', headers: { Origin: ORIGEM, 'Content-Type': 'application/json' }, body: JSON.stringify({ texto }) });
  const mp3 = new Uint8Array(400).fill(7);

  it('desligada por padrão: /saude avisa e /falar responde 404 (o app usa a voz do aparelho)', async () => {
    const env = envCom([]);
    expect(await (await api.fetch(new Request('https://api.exemplo/saude', { headers: { Origin: ORIGEM } }), env)).json()).toEqual({ ok: true, tts: false });
    expect((await api.fetch(pedidoFala('Oi!'), env)).status).toBe(404);
  });

  it('com modelo configurado: devolve o áudio (base64, fluxo ou link)', async () => {
    const b64 = btoa(String.fromCharCode(...mp3));
    for (const resposta of [{ audio: b64 }, new Response(mp3).body, mp3.buffer]) {
      const env = { ...envCom([resposta]), TTS_MODELO: 'xai/grok-tts', TTS_VOZ: 'ara' };
      const r = await api.fetch(pedidoFala('Oi! Eu vou te ajudar a fazer o ofício.'), env);
      expect(r.status).toBe(200);
      expect(r.headers.get('Content-Type')).toBe('audio/mpeg');
      expect(r.headers.get('Access-Control-Allow-Origin')).toBe(ORIGEM);
      expect(new Uint8Array(await r.arrayBuffer())).toEqual(mp3);
      const args = env.AI.run.mock.calls[0];
      expect(args[0]).toBe('xai/grok-tts');
      expect(args[1]).toMatchObject({ text: 'Oi! Eu vou te ajudar a fazer o ofício.', language: 'pt-BR', voice: 'ara' });
    }
  });

  it('recusa texto vazio ou grande demais', async () => {
    const env = { ...envCom([]), TTS_MODELO: 'xai/grok-tts' };
    expect((await api.fetch(pedidoFala(''), env)).status).toBe(400);
    expect((await api.fetch(pedidoFala('x'.repeat(401)), env)).status).toBe(413);
  });
});
