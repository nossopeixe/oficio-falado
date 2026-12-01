import { useCallback, useEffect, useRef, useState } from 'react';
import { INSTRUCAO_FIM_TELA } from '../voz/comandos';
import { escolherMotor, mensagemErro, ouvir, type Escuta, type ModoEscuta } from '../voz/ouvir';
import { Certo, Microfone as IconeMic, Parar } from './Icones';

export type EstadoMic = 'parado' | 'ouvindo' | 'pensando';

export function useEscuta() {
  const [estado, setEstado] = useState<EstadoMic>('parado');
  const [parcial, setParcial] = useState('');
  const [volume, setVolume] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [segundos, setSegundos] = useState(0);
  const escuta = useRef<Escuta | null>(null);
  const relogio = useRef<number | null>(null);

  const pararRelogio = () => { if (relogio.current) clearInterval(relogio.current); relogio.current = null; };

  const iniciar = useCallback((modo: ModoEscuta, aoFim: (t: string) => void, aoTeclado?: () => void, pararSe?: (t: string) => boolean) => {
    setErro(null);
    setParcial('');
    setSegundos(0);
    if (escolherMotor(modo) === 'teclado') { aoTeclado?.(); return; }
    setEstado('ouvindo');
    pararRelogio();
    relogio.current = window.setInterval(() => setSegundos((s) => s + 1), 1000);
    escuta.current = ouvir({
      modo,
      pararSe,
      aoParcial: (t) => { if (t === '…') { setEstado('pensando'); pararRelogio(); } else setParcial(t); },
      aoVolume: setVolume,
      aoFim: (t) => { pararRelogio(); setEstado('parado'); setVolume(0); setParcial(t); aoFim(t); },
      aoErro: (c) => {
        pararRelogio(); setEstado('parado'); setVolume(0);
        if (c === 'teclado') { aoTeclado?.(); return; }
        setErro(mensagemErro(c));
      },
    });
  }, []);

  const parar = useCallback(() => { escuta.current?.parar(); }, []);
  const cancelar = useCallback(() => { escuta.current?.cancelar(); pararRelogio(); setEstado('parado'); }, []);

  useEffect(() => () => { escuta.current?.cancelar(); pararRelogio(); }, []);
  return { estado, parcial, volume, erro, segundos, iniciar, parar, cancelar, setErro };
}

/**
 * Botão do microfone. Enquanto escuta, mostra como terminar: o botão verde "Terminei"
 * (quando aoTerminar é passado) e o lembrete de dizer "terminei".
 */
export function BotaoMicrofone({ estado, volume, aoTocar, rotulo, aoTerminar }: {
  estado: EstadoMic; volume: number; aoTocar: () => void; rotulo?: string; aoTerminar?: () => void;
}) {
  const ouvindo = estado === 'ouvindo';
  return (
    <div className="mic-area">
      <button
        type="button"
        className={`mic mic-${estado}`}
        onClick={aoTocar}
        disabled={estado === 'pensando'}
        aria-label={ouvindo ? 'Terminei de falar' : rotulo ?? 'Tocar para falar'}
        style={{ ['--volume' as string]: String(0.15 + volume * 0.6) }}
      >
        {ouvindo ? <Parar tamanho={44} /> : <IconeMic tamanho={52} />}
      </button>
      <span className="mic-rotulo" aria-hidden="true">
        {estado === 'pensando' ? 'Entendendo…' : ouvindo ? 'Ouvindo…' : rotulo ?? 'Toque para falar'}
      </span>
      {ouvindo && aoTerminar && (
        <>
          <p className="instrucao-fim" aria-live="polite">{INSTRUCAO_FIM_TELA}</p>
          <button type="button" className="botao botao-grande tom-sim botao-terminei" onClick={aoTerminar}>
            <Certo tamanho={40} />
            <span className="botao-textos"><span className="botao-titulo">Terminei</span></span>
          </button>
        </>
      )}
    </div>
  );
}

export const formatarTempo = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
