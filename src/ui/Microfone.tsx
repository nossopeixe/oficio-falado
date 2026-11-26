import { useCallback, useEffect, useRef, useState } from 'react';
import { escolherMotor, mensagemErro, ouvir, type Escuta, type ModoEscuta } from '../voz/ouvir';
import { Microfone as IconeMic, Parar } from './Icones';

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

  const iniciar = useCallback((modo: ModoEscuta, aoFim: (t: string) => void, aoTeclado?: () => void) => {
    setErro(null);
    setParcial('');
    setSegundos(0);
    if (escolherMotor(modo) === 'teclado') { aoTeclado?.(); return; }
    setEstado('ouvindo');
    pararRelogio();
    relogio.current = window.setInterval(() => setSegundos((s) => s + 1), 1000);
    escuta.current = ouvir({
      modo,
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

export function BotaoMicrofone({ estado, volume, aoTocar, rotulo }: { estado: EstadoMic; volume: number; aoTocar: () => void; rotulo?: string }) {
  const ouvindo = estado === 'ouvindo';
  return (
    <div className="mic-area">
      <button
        type="button"
        className={`mic mic-${estado}`}
        onClick={aoTocar}
        disabled={estado === 'pensando'}
        aria-label={ouvindo ? 'Parar de gravar' : rotulo ?? 'Tocar para falar'}
        style={{ ['--volume' as string]: String(0.15 + volume * 0.6) }}
      >
        {ouvindo ? <Parar tamanho={44} /> : <IconeMic tamanho={52} />}
      </button>
      <span className="mic-rotulo" aria-hidden="true">
        {estado === 'pensando' ? 'Entendendo…' : ouvindo ? 'Ouvindo… toque para parar' : rotulo ?? 'Toque para falar'}
      </span>
    </div>
  );
}

export const formatarTempo = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
