import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { gravar, ler } from '../dados/armazenamento';
import { caminhoAtual, terminou } from '../fluxo/motor';
import { desbloquearAudio, falar, pararFala } from '../voz/falar';
import { temGravacao, temWebSpeech } from '../voz/ouvir';
import { Barco, Mais, Microfone } from '../ui/Icones';
import { AltoFalante, Pular } from '../ui/Icones';
import { BotaoGrande, liberarAudio } from '../ui/componentes';

const APRESENTACAO =
  'Olá! Este aplicativo escreve ofícios para a sua cooperativa. Você fala, eu escrevo. ' +
  'Vou pedir para usar o microfone. Toque em permitir.';

async function pedirMicrofone(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}

export default function Abertura() {
  const nav = useNavigate();
  const { rascunho, continuarRascunho, descartarRascunho } = useApp();
  const [apresentando, setApresentando] = useState<string | null>(null);

  const comecar = async (destino: string) => {
    liberarAudio();
    desbloquearAudio();
    if (!ler('apresentou', false) && (temWebSpeech() || temGravacao())) {
      gravar('apresentou', true);
      setApresentando(destino);
      await falar(APRESENTACAO);
      const ok = await pedirMicrofone();
      if (!ok) {
        await falar('O microfone ficou bloqueado. Sem problema: você pode tocar nos botões ou usar o microfone do teclado.');
      }
    }
    nav(destino);
  };

  if (apresentando) {
    return (
      <main className="tela tela-abertura">
        <div className="cartao-confirmar">
          <AltoFalante tamanho={72} />
          <p className="texto-apresentacao" aria-live="polite">{APRESENTACAO}</p>
        </div>
        <BotaoGrande tom="claro" icone={<Pular tamanho={36} />} onClick={() => pararFala() /* o fluxo de comecar() segue: pede o microfone e avança */}>
          Pular
        </BotaoGrande>
      </main>
    );
  }

  return (
    <main className="tela tela-abertura">
      <div className="abertura-marca">
        <Barco tamanho={96} />
        <h1>Ofício Falado</h1>
        <p className="lema">Você fala, eu escrevo.</p>
      </div>

      {rascunho ? (
        <div className="pilha-botoes">
          <BotaoGrande
            icone={<Microfone tamanho={44} />}
            sub="Do ponto onde parou"
            onClick={() => {
              continuarRascunho();
              void comecar(terminou(rascunho) || !caminhoAtual(rascunho) ? '/revisao' : '/pergunta');
            }}
          >Continuar o ofício</BotaoGrande>
          <BotaoGrande tom="claro" icone={<Mais tamanho={40} />} onClick={() => { descartarRascunho(); void comecar('/escolher'); }}>
            Começar outro
          </BotaoGrande>
        </div>
      ) : (
        <BotaoGrande icone={<Microfone tamanho={48} />} sub="O aplicativo vai falar com você" onClick={() => void comecar('/escolher')}>
          Toque para começar
        </BotaoGrande>
      )}

      <nav className="links-rodape" aria-label="Mais informações">
        <Link to="/assinar">Como assinar</Link>
        <Link to="/privacidade">Privacidade</Link>
      </nav>
    </main>
  );
}
