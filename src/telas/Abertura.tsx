import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { gravar, ler } from '../dados/armazenamento';
import { caminhoAtual, terminou } from '../fluxo/motor';
import { desbloquearAudio, falar, pararFala } from '../voz/falar';
import { temGravacao, temWebSpeech } from '../voz/ouvir';
import { Barco, Mais, Microfone } from '../ui/Icones';
import { AltoFalante, Documento, Pular } from '../ui/Icones';
import { BotaoGrande, liberarAudio } from '../ui/componentes';
import { listarHistorico } from '../dados/historico';

const APRESENTACAO =
  'Oi! Eu vou te ajudar a fazer o ofício da cooperativa. Você fala, e eu escrevo. ' +
  'Agora vou pedir para usar o microfone, tá? É só tocar em permitir.';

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
        await falar('O microfone ficou bloqueado. Sem problema: dá para tocar nos botões ou usar o microfone do teclado.');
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
          <BotaoGrande tom="claro" icone={<Mais tamanho={40} />} onClick={() => { descartarRascunho(); void comecar('/municipio'); }}>
            Começar outro
          </BotaoGrande>
        </div>
      ) : (
        <BotaoGrande icone={<Microfone tamanho={48} />} sub="O aplicativo vai falar com você" onClick={() => void comecar('/municipio')}>
          Toque para começar
        </BotaoGrande>
      )}

      {listarHistorico().length > 0 && (
        <BotaoGrande tom="claro" icone={<Documento tamanho={40} />} sub={`${listarHistorico().length} neste celular`} onClick={() => { liberarAudio(); nav('/guardados'); }}>
          Ofícios guardados
        </BotaoGrande>
      )}

      <nav className="links-rodape" aria-label="Mais informações">
        <Link to="/assinar">Como assinar</Link>
        <Link to="/privacidade">Privacidade</Link>
      </nav>
    </main>
  );
}
