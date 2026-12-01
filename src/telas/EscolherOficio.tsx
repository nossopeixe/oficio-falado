import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { type Escolha, escolhaPelaFala } from '../fluxo/escolha';
import { falar } from '../voz/falar';
import { ICONES_MODELO, Microfone } from '../ui/Icones';
import { BotaoOuvir, Topo, useFalaAoAbrir } from '../ui/componentes';
import { BotaoMicrofone, useEscuta } from '../ui/Microfone';
import { RespostaSimNao } from '../ui/RespostaSimNao';

const FALA =
  'Qual ofício vamos fazer hoje? Tem dois prontos, de exemplo: reuniões com a Petrobras, e assembleias com a contabilidade. ' +
  'Para qualquer outro assunto, toque em outro assunto, ou toque no microfone e já me fala o assunto.';

export default function EscolherOficio() {
  const { cat, comecar, entidade, municipio } = useApp();
  const nav = useNavigate();
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const escolhido = escolha?.modelo ?? null;
  const escuta = useEscuta();
  useFalaAoAbrir(escolhido ? null : FALA);
  if (!entidade) return <Navigate to="/municipio" replace />;
  const quem = `${entidade.sigla || entidade.nome}${municipio ? ` · ${municipio.nome}` : ''}`;

  const falaDaEscolha = (e: Escolha) =>
    e.assunto ? `Outro assunto. O assunto é: ${e.assunto} Está certo?` : `${e.modelo.falaCartao} É esse?`;
  const selecionar = (e: Escolha) => {
    setEscolha(e);
    void falar(falaDaEscolha(e));
  };

  if (escolhido) {
    const Icone = ICONES_MODELO[escolhido.icone] ?? Microfone;
    return (
      <main className="tela">
        <Topo aoVoltar={() => setEscolha(null)} />
        <div className="cartao-confirmar">
          <Icone tamanho={88} />
          <h1>{escolhido.titulo}</h1>
          {escolha?.assunto && <p className="valor-destaque assunto-escolhido">Assunto: {escolha.assunto}</p>}
          <BotaoOuvir texto={falaDaEscolha(escolha!)} />
        </div>
        <RespostaSimNao
          sim={escolha?.assunto ? 'Sim, está certo' : 'Sim, é esse'}
          nao="Não, voltar"
          aoSim={() => { comecar(escolhido.id, escolha?.assunto ? { assunto: escolha.assunto } : {}); nav('/pergunta'); }}
          aoNao={() => setEscolha(null)}
        />
      </main>
    );
  }

  return (
    <main className="tela">
      <Topo voltarPara="/cooperativa" />
      <p className="rotulo-pequeno">{quem}</p>
      <h1 className="pergunta-titulo">Qual ofício?</h1>
      <BotaoOuvir texto={FALA} />
      <div className="grade-cartoes">
        {cat.modelos.map((m) => {
          const Icone = ICONES_MODELO[m.icone] ?? Microfone;
          return (
            <button key={m.id} type="button" className={`cartao-modelo${m.id === 'livre' ? ' cartao-outro' : ''}`} onClick={() => selecionar({ modelo: m })}>
              <Icone tamanho={72} />
              <span>{m.titulo}</span>
              {m.subtitulo && <small className="cartao-subtitulo">{m.subtitulo}</small>}
            </button>
          );
        })}
      </div>
      <BotaoMicrofone
        estado={escuta.estado}
        volume={escuta.volume}
        rotulo="Ou toque e fale o assunto"
        aoTerminar={() => escuta.parar()}
        aoTocar={() => {
          if (escuta.estado === 'ouvindo') { escuta.parar(); return; }
          escuta.iniciar('curto', (t) => {
            const e = escolhaPelaFala(t, cat.modelos);
            if (e) selecionar(e);
            else void falar('Desculpa, não entendi. Pode falar o assunto de novo, ou tocar no desenho?');
          });
        }}
      />
      {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
    </main>
  );
}
