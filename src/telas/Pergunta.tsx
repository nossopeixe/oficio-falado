import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { interpolar } from '../fluxo/dados';
import {
  acharPergunta, caminhoAtual, confirmar, pular, responder, responderRelato, terminou, voltar,
} from '../fluxo/motor';
import { dataExtenso, eVazio, normalizar, numero } from '../normalizar';
import { redigir } from '../redacao/cliente';
import type { ContextoRedacao } from '../redacao/redatorLocal';
import type {
  PerguntaConfirmar, PerguntaEscolher, PerguntaFalar, PerguntaRelato, Redacao, Valores,
} from '../tipos';
import { INSTRUCAO_FIM } from '../voz/comandos';
import { falar, frases } from '../voz/falar';
import { Pular, Teclado } from '../ui/Icones';
import { Aviso, BotaoGrande, BotaoOuvir, Carregando, Progresso, Topo, useFalaAoAbrir } from '../ui/componentes';
import { BotaoMicrofone, formatarTempo, useEscuta } from '../ui/Microfone';
import { RespostaSimNao } from '../ui/RespostaSimNao';

export default function Pergunta() {
  const { estado, modelo, cat, dados, atualizar } = useApp();
  const nav = useNavigate();

  const fim = estado ? terminou(estado) : false;
  useEffect(() => { if (fim) nav('/revisao', { replace: true }); }, [fim, nav]);
  if (!estado || !modelo || !dados) return <Navigate to="/escolher" replace />;
  if (fim) return null;

  const caminho = caminhoAtual(estado);
  const p = acharPergunta(caminho, modelo, cat);
  const aoVoltar = () => {
    if (estado.voltarParaRevisao) return nav('/revisao');
    if (estado.pos === 0) return nav('/escolher');
    atualizar(voltar(estado));
  };

  const corpo = (() => {
    switch (p.tipo) {
      case 'confirmarValor':
        return <ConfirmarValor p={p} dados={dados} aoResponder={(sim) => atualizar(confirmar(estado, sim, modelo, cat))} />;
      case 'escolher':
        return <Escolher p={p} dados={dados} atual={Number(estado.valores[p.campo])} aoEscolher={(n) => atualizar(responder(estado, p.campo, n))} />;
      case 'falar':
        return <Falar p={p} dados={dados} aoResponder={(v) => atualizar(responder(estado, p.campo, v))} />;
      case 'relatoLivre': {
        const ctx: ContextoRedacao = {
          entidade_artigo: String(dados.entidade_artigo),
          entidade_nome: String(dados.entidade_nome),
          entidade_sigla: String(dados.entidade_sigla || dados.entidade_curta),
          municipio: String(dados.municipio),
          destinatario: String(dados.destinatario ?? ''),
          ac: String(dados.ac ?? ''),
          modelo_titulo: modelo.titulo,
          pedido_do_modelo: dados.pedido_resumo ? String(dados.pedido_resumo) : undefined,
          assunto: dados.assunto ? String(dados.assunto) : undefined,
        };
        return (
          <Relato
            p={p}
            contexto={ctx}
            aoConcluir={(relato, r) => atualizar(responderRelato(estado, p.campo, relato, r))}
            aoPular={() => atualizar(pular(estado, p.campo))}
          />
        );
      }
    }
  })();

  return (
    <main className="tela">
      <Topo aoVoltar={aoVoltar} />
      {!estado.voltarParaRevisao && <Progresso total={estado.fila.length} atual={estado.pos} />}
      <div key={caminho} className="pergunta">{corpo}</div>
    </main>
  );
}

// ——— confirmarValor ———
function ConfirmarValor({ p, dados, aoResponder }: { p: PerguntaConfirmar; dados: Valores; aoResponder: (sim: boolean) => void }) {
  const fala = interpolar(p.fala, dados);
  useFalaAoAbrir(fala);
  return (
    <>
      <div className="valor-destaque">{interpolar(p.texto, dados)}</div>
      <BotaoOuvir texto={fala} />
      <RespostaSimNao aoSim={() => aoResponder(true)} aoNao={() => aoResponder(false)} />
    </>
  );
}

// ——— escolher ———
function Escolher({ p, dados, atual, aoEscolher }: { p: PerguntaEscolher; dados: Valores; atual: number; aoEscolher: (n: number) => void }) {
  const fala = interpolar(p.fala, dados);
  const escuta = useEscuta();
  useFalaAoAbrir(fala);
  return (
    <>
      <h1 className="pergunta-titulo">{interpolar(p.texto, dados)}</h1>
      <BotaoOuvir texto={fala} />
      <div className="grade-numeros" role="group" aria-label={p.texto}>
        {p.opcoes.map((n) => (
          <button key={n} type="button" className={`botao-numero${n === atual ? ' atual' : ''}`} onClick={() => aoEscolher(n)} aria-label={`${n}${n === atual ? ' (sugerido)' : ''}`}>
            <span className="numero-grande">{n}</span>
            <span className="pontinhos" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>
          </button>
        ))}
      </div>
      <BotaoMicrofone
        estado={escuta.estado}
        volume={escuta.volume}
        rotulo="Ou toque e fale o número"
        aoTerminar={() => escuta.parar()}
        aoTocar={() => {
          if (escuta.estado === 'ouvindo') { escuta.parar(); return; }
          escuta.iniciar('curto', (t) => {
            const n = numero(t);
            if (n !== null && p.opcoes.includes(n)) aoEscolher(n);
            else void falar('Desculpa, não entendi. Pode tocar no número?');
          }, undefined, (t) => { const n = numero(t); return n !== null && p.opcoes.includes(n); });
        }}
      />
      {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
    </>
  );
}

// ——— falar ———
export function Falar({ p, dados, aoResponder }: { p: PerguntaFalar; dados: Valores; aoResponder: (v: string) => void }) {
  const fala = `${interpolar(p.fala, dados)} ${INSTRUCAO_FIM}`;
  const escuta = useEscuta();
  const [entendido, setEntendido] = useState<string | null>(null);
  const [teclado, setTeclado] = useState(false);
  const [digitado, setDigitado] = useState('');
  useFalaAoAbrir(entendido === null && !teclado ? fala : null);

  const mostrar = (v: string) => (p.normalizar === 'data' ? dataExtenso(v) : v);

  const tratar = (t: string) => {
    if (p.opcional && eVazio(t)) {
      void falar('Tudo bem, fica em branco.');
      aoResponder('');
      return;
    }
    const v = normalizar(p.normalizar, t);
    if (!v) { void falar('Desculpa, não entendi. Vamos tentar de novo?'); return; }
    setTeclado(false);
    setEntendido(v);
    void falar(`Anotei: ${mostrar(v)}. Está certo?`);
  };

  if (entendido !== null) {
    return (
      <>
        <p className="rotulo-pequeno">Anotei:</p>
        <div className="valor-destaque">{mostrar(entendido)}</div>
        <BotaoOuvir texto={`Anotei: ${mostrar(entendido)}. Está certo?`} />
        <RespostaSimNao aoSim={() => aoResponder(entendido)} aoNao={() => setEntendido(null)} nao="Não, falar de novo" />
        <button type="button" className="botao botao-link" onClick={() => { setEntendido(null); setTeclado(true); setDigitado(mostrar(entendido)); }}>
          <Teclado tamanho={28} /> Escrever
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="pergunta-titulo">{interpolar(p.texto, dados)}</h1>
      <BotaoOuvir texto={fala} />
      {teclado ? (
        <form className="formulario-teclado" onSubmit={(e) => { e.preventDefault(); if (digitado.trim()) tratar(digitado); }}>
          <label htmlFor={`campo-${p.id}`}>Escreva aqui (ou toque no microfone do teclado para falar)</label>
          <textarea id={`campo-${p.id}`} rows={3} value={digitado} onChange={(e) => setDigitado(e.target.value)} autoFocus />
          <BotaoGrande tom="sim" onClick={() => digitado.trim() && tratar(digitado)}>Pronto</BotaoGrande>
        </form>
      ) : (
        <>
          <BotaoMicrofone
            estado={escuta.estado}
            volume={escuta.volume}
            aoTerminar={() => escuta.parar()}
            aoTocar={() => (escuta.estado === 'ouvindo' ? escuta.parar() : escuta.iniciar('curto', tratar, () => setTeclado(true)))}
          />
          {escuta.parcial && <p className="transcricao" aria-live="polite">“{escuta.parcial}”</p>}
          {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
          <button type="button" className="botao botao-link" onClick={() => { escuta.cancelar(); setTeclado(true); }}>
            <Teclado tamanho={28} /> Escrever
          </button>
        </>
      )}
      {p.opcional && (
        <BotaoGrande tom="claro" icone={<Pular tamanho={36} />} onClick={() => { escuta.cancelar(); aoResponder(''); }}>Pular (fica em branco)</BotaoGrande>
      )}
    </>
  );
}

// ——— relatoLivre ———
function Relato({ p, contexto, aoConcluir, aoPular }: {
  p: PerguntaRelato; contexto: ContextoRedacao; aoConcluir: (relato: string, r: Redacao) => void; aoPular: () => void;
}) {
  const escuta = useEscuta();
  const [fase, setFase] = useState<'ouvir' | 'escrevendo' | 'confirmar' | 'teclado'>('ouvir');
  const [relato, setRelato] = useState('');
  const [redacao, setRedacao] = useState<Redacao | null>(null);
  const falaPergunta = `${p.fala} ${INSTRUCAO_FIM}`;
  useFalaAoAbrir(fase === 'ouvir' ? falaPergunta : null);

  const escrever = async (texto: string) => {
    setRelato(texto);
    setFase('escrevendo');
    const r = await redigir(p.modoIA, texto, contexto);
    setRedacao(r);
    setFase('confirmar');
    const aviso = r.avisos.length ? ' Atenção: peça para alguém da diretoria ler este ofício antes de enviar.' : '';
    void falar(`Entendi assim: ${r.resumo_simples || 'escrevi o texto.'}${aviso} É isso mesmo?`);
  };

  if (fase === 'escrevendo') return <Carregando texto="Escrevendo o ofício…" />;

  if (fase === 'confirmar' && redacao) {
    const completo = [redacao.assunto ? `Assunto: ${redacao.assunto}` : '', ...redacao.paragrafos].filter(Boolean).join('\n');
    return (
      <>
        <p className="rotulo-pequeno">Entendi assim:</p>
        <div className="valor-destaque texto-medio">{redacao.resumo_simples || '(texto escrito)'}</div>
        {redacao.avisos.length > 0 && (
          <Aviso>
            <strong>Peça para alguém da diretoria ler antes de enviar.</strong>
            <ul>{redacao.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          </Aviso>
        )}
        <BotaoOuvir texto={completo} rotulo="Ouvir o texto completo" />
        <RespostaSimNao aoSim={() => aoConcluir(relato, redacao)} aoNao={() => { setRedacao(null); setFase('ouvir'); }} nao="Não, falar de novo" />
        <details className="texto-escrito">
          <summary>Ver o texto escrito</summary>
          {frases(completo).length > 0 && completo.split('\n').map((t, i) => <p key={i}>{t}</p>)}
        </details>
      </>
    );
  }

  return (
    <>
      <h1 className="pergunta-titulo">{p.texto}</h1>
      <BotaoOuvir texto={falaPergunta} />
      {fase === 'teclado' ? (
        <form className="formulario-teclado" onSubmit={(e) => { e.preventDefault(); if (relato.trim()) void escrever(relato); }}>
          <label htmlFor={`relato-${p.id}`}>Escreva aqui (ou toque no microfone do teclado para falar)</label>
          <textarea id={`relato-${p.id}`} rows={6} value={relato} onChange={(e) => setRelato(e.target.value)} autoFocus />
          <BotaoGrande tom="sim" onClick={() => relato.trim() && void escrever(relato)}>Pronto</BotaoGrande>
        </form>
      ) : (
        <>
          {escuta.estado === 'ouvindo' && <p className="relogio" aria-live="off">{formatarTempo(escuta.segundos)} de 3:00</p>}
          <BotaoMicrofone
            estado={escuta.estado}
            volume={escuta.volume}
            aoTerminar={() => escuta.parar()}
            aoTocar={() => (escuta.estado === 'ouvindo' ? escuta.parar() : escuta.iniciar('longo', (t) => void escrever(t), () => setFase('teclado')))}
          />
          {escuta.parcial && escuta.parcial !== '…' && <p className="transcricao" aria-live="polite">“{escuta.parcial}”</p>}
          {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
          <button type="button" className="botao botao-link" onClick={() => { escuta.cancelar(); setFase('teclado'); }}>
            <Teclado tamanho={28} /> Escrever
          </button>
        </>
      )}
      {p.opcional && (
        <BotaoGrande tom="claro" icone={<Pular tamanho={36} />} onClick={() => { escuta.cancelar(); aoPular(); }}>Pular</BotaoGrande>
      )}
    </>
  );
}
