import { apagarHistorico } from '../dados/historico';
import { apagar } from '../dados/armazenamento';
import { Assinatura, Cadeado } from '../ui/Icones';
import { BotaoGrande, BotaoOuvir, Topo, useFalaAoAbrir } from '../ui/componentes';
import { NOTA_LEGAL_PRIVACIDADE, TEXTO_ASSINAR, TEXTO_PRIVACIDADE } from './textos';
import { useState } from 'react';

export function ComoAssinar() {
  const fala = `Como assinar. ${TEXTO_ASSINAR.join(' ')}`;
  useFalaAoAbrir(fala);
  return (
    <main className="tela tela-texto">
      <Topo voltarPara="/" />
      <h1 className="pergunta-titulo"><Assinatura tamanho={40} /> Como assinar</h1>
      <BotaoOuvir texto={fala} />
      {TEXTO_ASSINAR.map((t) => <p key={t}>{t}</p>)}
      <p><a href="https://assinador.iti.br" target="_blank" rel="noopener noreferrer">Abrir o assinador do gov.br</a></p>
    </main>
  );
}

export function Privacidade() {
  const fala = TEXTO_PRIVACIDADE.join(' ');
  const [apagado, setApagado] = useState(false);
  useFalaAoAbrir(fala);
  return (
    <main className="tela tela-texto">
      <Topo voltarPara="/" />
      <h1 className="pergunta-titulo"><Cadeado tamanho={40} /> Privacidade</h1>
      <BotaoOuvir texto={fala} />
      {TEXTO_PRIVACIDADE.map((t) => <p key={t}>{t}</p>)}
      <p className="nota">{NOTA_LEGAL_PRIVACIDADE}</p>
      <BotaoGrande tom="nao" onClick={() => { apagarHistorico(); apagar('rascunho'); setApagado(true); }}>
        Apagar os ofícios guardados neste celular
      </BotaoGrande>
      {apagado && <p className="sucesso" role="status">Pronto, apagado.</p>}
    </main>
  );
}
