import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { falar, pararFala, temFala } from '../voz/falar';
import { AltoFalante, Atencao, Barco, Voltar } from './Icones';

// Áudio só toca depois do primeiro toque (regra dos navegadores).
let audioLiberado = false;
export const liberarAudio = () => { audioLiberado = true; };
export const audioEstaLiberado = () => audioLiberado;

/** Fala o texto quando a tela abre (e quando o texto muda). */
export function useFalaAoAbrir(texto: string | null | undefined, ativo = true) {
  useEffect(() => {
    if (!texto || !ativo || !audioLiberado) return;
    const t = setTimeout(() => { void falar(texto); }, 250);
    return () => { clearTimeout(t); pararFala(); };
  }, [texto, ativo]);
}

export function BotaoOuvir({ texto, rotulo = 'Ouvir de novo', compacto = false }: { texto: string; rotulo?: string; compacto?: boolean }) {
  const [falando, setFalando] = useState(false);
  if (!temFala()) return null;
  return (
    <button
      type="button"
      className={`botao botao-ouvir${compacto ? ' compacto' : ''}`}
      aria-pressed={falando}
      onClick={async (e) => {
        e.stopPropagation();
        liberarAudio();
        if (falando) { pararFala(); setFalando(false); return; }
        setFalando(true);
        await falar(texto);
        setFalando(false);
      }}
    >
      <AltoFalante tamanho={compacto ? 28 : 32} />
      <span>{falando ? 'Parar' : rotulo}</span>
    </button>
  );
}

export function BotaoGrande({ icone, children, sub, tom = 'principal', onClick, disabled, rotuloAria }: {
  icone?: ReactNode; children: ReactNode; sub?: string; tom?: 'principal' | 'sim' | 'nao' | 'claro' | 'atencao';
  onClick?: () => void; disabled?: boolean; rotuloAria?: string;
}) {
  return (
    <button type="button" className={`botao botao-grande tom-${tom}`} onClick={onClick} disabled={disabled} aria-label={rotuloAria}>
      {icone}
      <span className="botao-textos">
        <span className="botao-titulo">{children}</span>
        {sub && <span className="botao-sub">{sub}</span>}
      </span>
    </button>
  );
}

export function Progresso({ total, atual }: { total: number; atual: number }) {
  const pct = total <= 1 ? 100 : Math.min(100, (atual / (total - 1)) * 100);
  return (
    <div className="progresso" role="img" aria-label={`Pergunta ${Math.min(atual + 1, total)} de ${total}`}>
      <div className="progresso-linha" />
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`boia${i < atual ? ' feita' : ''}`} style={{ left: `${total <= 1 ? 100 : (i / (total - 1)) * 100}%` }} />
      ))}
      <span className="progresso-barco" style={{ left: `${pct}%` }}><Barco tamanho={34} /></span>
    </div>
  );
}

export function Topo({ voltarPara, aoVoltar, titulo }: { voltarPara?: string; aoVoltar?: () => void; titulo?: string }) {
  const nav = useNavigate();
  const toque = useRef<number | null>(null);
  return (
    <header className="topo">
      {(voltarPara || aoVoltar) ? (
        <button type="button" className="botao botao-voltar" onClick={() => (aoVoltar ? aoVoltar() : nav(voltarPara!))}>
          <Voltar tamanho={28} /><span>Voltar</span>
        </button>
      ) : <span className="espaco-voltar" />}
      <button
        type="button"
        className="logo"
        aria-label="Ofício Falado. Segure para abrir o modo técnico."
        onPointerDown={() => { toque.current = window.setTimeout(() => nav('/tecnico'), 2000); }}
        onPointerUp={() => { if (toque.current) clearTimeout(toque.current); }}
        onPointerLeave={() => { if (toque.current) clearTimeout(toque.current); }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Barco tamanho={30} />
        <span>{titulo ?? 'Ofício Falado'}</span>
      </button>
    </header>
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <div className="aviso" role="status">
      <Atencao tamanho={32} />
      <div>{children}</div>
    </div>
  );
}

export function Carregando({ texto }: { texto: string }) {
  return (
    <div className="carregando" role="status" aria-live="polite">
      <span className="barco-balanca"><Barco tamanho={64} /></span>
      <p>{texto}</p>
    </div>
  );
}
