import { useState } from 'react';
import { simNao } from '../normalizar';
import { falar } from '../voz/falar';
import { Certo, Lapis } from './Icones';
import { BotaoGrande } from './componentes';
import { BotaoMicrofone, useEscuta } from './Microfone';

/** Sim/Não por toque ou por voz. Depois de 2 falas não entendidas, sobram só os botões. */
export function RespostaSimNao({ aoSim, aoNao, sim = 'Sim, está certo', nao = 'Não, quero mudar' }: {
  aoSim: () => void; aoNao: () => void; sim?: string; nao?: string;
}) {
  const escuta = useEscuta();
  const [falhas, setFalhas] = useState(0);

  const ouvirResposta = () => {
    if (escuta.estado === 'ouvindo') { escuta.parar(); return; }
    escuta.iniciar('curto', (t) => {
      const r = simNao(t);
      if (r === true) aoSim();
      else if (r === false) aoNao();
      else {
        setFalhas((f) => f + 1);
        void falar('Desculpa, não entendi. Pode dizer sim ou não, ou tocar num botão.');
      }
    }, () => setFalhas(2), (t) => simNao(t) !== null);
  };

  return (
    <div className="resposta-sim-nao">
      <div className="par-botoes">
        <BotaoGrande tom="sim" icone={<Certo tamanho={40} />} onClick={aoSim}>{sim}</BotaoGrande>
        <BotaoGrande tom="nao" icone={<Lapis tamanho={40} />} onClick={aoNao}>{nao}</BotaoGrande>
      </div>
      {falhas < 2 && (
        <>
          <BotaoMicrofone estado={escuta.estado} volume={escuta.volume} aoTocar={ouvirResposta} rotulo="Ou toque e diga sim ou não" />
          {escuta.parcial && <p className="transcricao" aria-live="polite">“{escuta.parcial}”</p>}
          {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
        </>
      )}
    </div>
  );
}
