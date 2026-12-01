import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { semAcento } from '../normalizar/texto';
import type { Modelo } from '../tipos';
import { falar } from '../voz/falar';
import { ICONES_MODELO, Microfone } from '../ui/Icones';
import { BotaoOuvir, Topo, useFalaAoAbrir } from '../ui/componentes';
import { BotaoMicrofone, useEscuta } from '../ui/Microfone';
import { RespostaSimNao } from '../ui/RespostaSimNao';

const FALA = 'Qual ofício vamos fazer hoje? Toque no desenho para ouvir.';

/** Reconhece o modelo pela fala: "o da Petrobras", "contabilidade", "outro". */
export function modeloPelaFala(fala: string, modelos: Modelo[]): Modelo | null {
  const t = semAcento(fala.toLowerCase());
  if (/petro|reuni|grupo de trabalho|\bgt\b/.test(t)) return modelos.find((m) => m.id === 'petrobras_gt') ?? null;
  if (/contab|contador|assembl/.test(t)) return modelos.find((m) => m.id === 'contadora_ago') ?? null;
  if (/outr|diferente|livre|novo/.test(t)) return modelos.find((m) => m.id === 'livre') ?? null;
  return modelos.find((m) => t.includes(semAcento(m.titulo.toLowerCase()))) ?? null;
}

export default function EscolherOficio() {
  const { cat, comecar, entidade, municipio } = useApp();
  const nav = useNavigate();
  const [escolhido, setEscolhido] = useState<Modelo | null>(null);
  const escuta = useEscuta();
  useFalaAoAbrir(escolhido ? null : FALA);
  if (!entidade) return <Navigate to="/municipio" replace />;
  const quem = `${entidade.sigla || entidade.nome}${municipio ? ` · ${municipio.nome}` : ''}`;

  const selecionar = (m: Modelo) => {
    setEscolhido(m);
    void falar(`${m.falaCartao} É esse?`);
  };

  if (escolhido) {
    const Icone = ICONES_MODELO[escolhido.icone] ?? Microfone;
    return (
      <main className="tela">
        <Topo aoVoltar={() => setEscolhido(null)} />
        <div className="cartao-confirmar">
          <Icone tamanho={88} />
          <h1>{escolhido.titulo}</h1>
          <BotaoOuvir texto={`${escolhido.falaCartao} É esse?`} />
        </div>
        <RespostaSimNao
          sim="Sim, é esse"
          nao="Não, voltar"
          aoSim={() => { comecar(escolhido.id); nav('/pergunta'); }}
          aoNao={() => setEscolhido(null)}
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
            <button key={m.id} type="button" className="cartao-modelo" onClick={() => selecionar(m)}>
              <Icone tamanho={72} />
              <span>{m.titulo}</span>
            </button>
          );
        })}
      </div>
      <BotaoMicrofone
        estado={escuta.estado}
        volume={escuta.volume}
        rotulo="Ou toque e diga qual ofício"
        aoTerminar={() => escuta.parar()}
        aoTocar={() => {
          if (escuta.estado === 'ouvindo') { escuta.parar(); return; }
          escuta.iniciar('curto', (t) => {
            const m = modeloPelaFala(t, cat.modelos);
            if (m) selecionar(m);
            else void falar('Desculpa, não entendi. Pode tocar no desenho do ofício?');
          }, undefined, (t) => modeloPelaFala(t, cat.modelos) !== null);
        }}
      />
      {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
    </main>
  );
}
