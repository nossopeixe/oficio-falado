import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { municipioPelaFala } from '../dados/catalogo';
import { falar } from '../voz/falar';
import { BotaoOuvir, Topo, useFalaAoAbrir } from '../ui/componentes';
import { BotaoMicrofone, useEscuta } from '../ui/Microfone';

const FALA = 'De qual município é a cooperativa? Toque no nome, ou fale.';

/** Passo 1: município de atuação (os 10 do PEA Pescarte). */
export default function Municipio() {
  const { ents, selecao, escolherMunicipio } = useApp();
  const nav = useNavigate();
  const escuta = useEscuta();
  useFalaAoAbrir(FALA);

  const escolher = (id: string) => {
    escuta.cancelar();
    escolherMunicipio(id);
    nav('/cooperativa');
  };

  return (
    <main className="tela">
      <Topo voltarPara="/" />
      <h1 className="pergunta-titulo">De qual município?</h1>
      <BotaoOuvir texto={FALA} />
      <div className="grade-municipios" role="group" aria-label="Municípios do PEA Pescarte">
        {ents.municipios.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`botao-municipio${selecao.municipioId === m.id ? ' atual' : ''}`}
            onClick={() => escolher(m.id)}
          >
            {m.nome}
            {selecao.municipioId === m.id && <small>último usado</small>}
          </button>
        ))}
      </div>
      <BotaoMicrofone
        estado={escuta.estado}
        volume={escuta.volume}
        rotulo="Ou toque e fale o município"
        aoTerminar={() => escuta.parar()}
        aoTocar={() => {
          if (escuta.estado === 'ouvindo') { escuta.parar(); return; }
          escuta.iniciar('curto', (t) => {
            const m = municipioPelaFala(t, ents.municipios);
            if (m) escolher(m.id);
            else void falar('Desculpa, não achei esse município. Pode tocar no nome?');
          }, undefined, (t) => municipioPelaFala(t, ents.municipios) !== null);
        }}
      />
      {escuta.parcial && <p className="transcricao" aria-live="polite">“{escuta.parcial}”</p>}
      {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
    </main>
  );
}
