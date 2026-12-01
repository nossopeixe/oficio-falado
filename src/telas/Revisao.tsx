import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { interpolar } from '../fluxo/dados';
import { editar, todasPerguntas } from '../fluxo/motor';
import { baixarModelo, preencher, textoDoDocx } from '../documento/preencherDocx';
import type { Pergunta, Valores } from '../tipos';
import { falar, frases, pararFala } from '../voz/falar';
import { AltoFalante, Certo, Lapis } from '../ui/Icones';
import { Aviso, BotaoGrande, BotaoOuvir, Carregando, Topo, useFalaAoAbrir } from '../ui/componentes';

// O último .docx gerado fica em memória para a tela "Pronto" não refazer à toa.
export const ultimoDocx: { bytes: Uint8Array | null; chave: string } = { bytes: null, chave: '' };

function resumoDe(dados: Valores, resumos: string[]): string {
  const destino = String(dados.destinatario ?? '').split('\n')[0];
  const quem = [dados.signatario_nome, dados.signatario_cargo].filter(Boolean).join(', ');
  const partes = [
    `Ofício para ${destino}.`,
    dados.assunto ? `Assunto: ${dados.assunto}` : '',
    ...resumos,
    quem ? `Quem assina: ${quem}.` : 'O nome de quem assina ficou em branco, para escrever à mão.',
  ];
  return partes.filter(Boolean).join(' ');
}

function valorMostrado(p: Pergunta, dados: Valores): string {
  switch (p.tipo) {
    case 'confirmarValor': return interpolar(p.texto, dados).replace(/\n/g, ' · ');
    case 'escolher': return String(dados[p.campo]);
    case 'falar': return String(dados[p.campo] || 'Em branco');
    case 'relatoLivre': {
      const v = dados[p.campo];
      return Array.isArray(v) && v.length ? `${v.length} parágrafo(s)` : 'Nada acrescentado';
    }
  }
}

export default function Revisao() {
  const { estado, modelo, cat, dados, atualizar, modoTecnico } = useApp();
  const nav = useNavigate();
  const [docx, setDocx] = useState<Uint8Array | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(-1);
  const [mudando, setMudando] = useState(false);
  const [editandoTexto, setEditandoTexto] = useState(false);
  const pagina = useRef<HTMLDivElement>(null);

  const chave = JSON.stringify(dados);
  useEffect(() => {
    if (!modelo || !dados) return;
    let vivo = true;
    setErro(null);
    baixarModelo(modelo.arquivo)
      .then((m) => preencher(m, dados, { titulo: String(dados.assunto ?? modelo.titulo), autor: String(dados.entidade_curta) }))
      .then((b) => { if (vivo) { setDocx(b); ultimoDocx.bytes = b; ultimoDocx.chave = chave; } })
      .catch((e: Error) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  // Página renderizada do jeito que vai sair (docx-preview), ajustada à largura da tela.
  useEffect(() => {
    if (!docx || !pagina.current) return;
    const alvo = pagina.current;
    let vivo = true;
    import('docx-preview').then(({ renderAsync }) =>
      renderAsync(new Blob([docx as BlobPart]), alvo, undefined, { inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true, experimental: false }),
    ).then(() => {
      if (!vivo) return;
      const sec = alvo.querySelector<HTMLElement>('section.docx');
      if (!sec) return;
      const escala = Math.min(1, (alvo.clientWidth - 8) / sec.offsetWidth);
      const embrulho = alvo.querySelector<HTMLElement>('.docx-wrapper');
      if (embrulho) {
        embrulho.style.transform = `scale(${escala})`;
        embrulho.style.transformOrigin = 'top left';
        alvo.style.height = `${embrulho.scrollHeight * escala}px`;
      }
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [docx]);

  const resumos = useMemo(() => Object.values(estado?.redacoes ?? {}).map((r) => r.resumo_simples).filter(Boolean), [estado]);
  const avisos = useMemo(() => Object.values(estado?.redacoes ?? {}).flatMap((r) => r.avisos), [estado]);
  const textoFalado = dados ? resumoDe(dados, resumos) + (avisos.length ? ' Atenção: peça para alguém da diretoria ler este ofício antes de enviar.' : '') : '';
  useFalaAoAbrir(docx && !mudando ? `Pronto, montei o ofício. ${textoFalado} Se estiver tudo certo, toque no botão verde.` : null);

  if (!estado || !modelo || !dados) return <Navigate to="/escolher" replace />;

  const paragrafos = docx ? textoDoDocx(docx).filter((t) => t.trim() && !/^_+$/.test(t)) : [];

  const lerTudo = async () => {
    if (lendo >= 0) { pararFala(); setLendo(-1); return; }
    const lista = paragrafos.flatMap((p, i) => frases(p).map((f) => ({ f, i })));
    let idx = 0;
    setLendo(0);
    await falar(lista.map((x) => x.f).join('\n'), (k) => { idx = k; setLendo(k >= 0 ? lista[k]?.i ?? -1 : -1); });
    void idx;
    setLendo(-1);
  };

  if (mudando) {
    return (
      <main className="tela">
        <Topo aoVoltar={() => setMudando(false)} />
        <h1 className="pergunta-titulo">O que você quer mudar?</h1>
        <BotaoOuvir texto="O que você quer mudar? Toque no item." />
        <ul className="lista-mudar">
          {todasPerguntas(modelo, cat).map((p) => (
            <li key={p.id}>
              <button type="button" className="item-mudar" onClick={() => { atualizar(editar(estado, p.id, modelo, cat)); nav('/pergunta'); }}>
                <span className="item-rotulo">{interpolar(p.texto, dados).split('\n')[0]}</span>
                <span className="item-valor">{valorMostrado(p, dados)}</span>
                <Lapis tamanho={28} />
              </button>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main className="tela tela-revisao">
      <Topo aoVoltar={() => setMudando(true)} />
      <h1 className="pergunta-titulo">Veja como ficou</h1>
      {erro && <Aviso><strong>Não deu para montar o ofício.</strong> {erro}</Aviso>}
      {avisos.length > 0 && (
        <Aviso>
          <strong>Peça para alguém da diretoria ler este ofício antes de enviar.</strong>
          <ul>{[...new Set(avisos)].map((a) => <li key={a}>{a}</li>)}</ul>
        </Aviso>
      )}
      <div className="acoes-leitura">
        <BotaoOuvir texto={textoFalado} rotulo="Ouvir o resumo" />
        <button type="button" className="botao botao-ouvir" aria-pressed={lendo >= 0} onClick={() => void lerTudo()} disabled={!docx}>
          <AltoFalante tamanho={32} /><span>{lendo >= 0 ? 'Parar' : 'Ouvir o ofício inteiro'}</span>
        </button>
      </div>

      {!docx && !erro && <Carregando texto="Montando o ofício…" />}
      <div className="pagina-docx" ref={pagina} aria-label="Prévia do ofício" />

      {lendo >= 0 && (
        <ol className="leitura" aria-live="polite">
          {paragrafos.map((p, i) => <li key={i} className={i === lendo ? 'lendo' : ''}>{p}</li>)}
        </ol>
      )}

      {modoTecnico && (
        <section className="painel-tecnico">
          <button type="button" className="botao botao-link" onClick={() => setEditandoTexto((v) => !v)}>
            <Lapis tamanho={24} /> {editandoTexto ? 'Fechar edição de texto' : 'Editar texto (modo técnico)'}
          </button>
          {editandoTexto && <EditorTexto />}
        </section>
      )}

      <div className="pilha-botoes fixa-embaixo">
        <BotaoGrande tom="nao" icone={<Lapis tamanho={36} />} onClick={() => setMudando(true)}>Mudar alguma coisa</BotaoGrande>
        <BotaoGrande tom="sim" icone={<Certo tamanho={40} />} onClick={() => nav('/pronto')} disabled={!docx}>Está tudo certo</BotaoGrande>
      </div>
    </main>
  );
}

/** Edição direta de assunto e parágrafos (só no modo técnico). */
function EditorTexto() {
  const { estado, atualizar } = useApp();
  if (!estado) return null;
  const v = estado.valores;
  const listas = (['paragrafos', 'paragrafos_extras'] as const).filter((c) => Array.isArray(v[c]));
  const set = (campo: string, valor: Valores[string]) => atualizar({ ...estado, valores: { ...v, [campo]: valor } });
  return (
    <div className="editor-texto">
      {typeof v.assunto === 'string' && (
        <label>Assunto
          <textarea rows={2} defaultValue={v.assunto} onBlur={(e) => set('assunto', e.target.value.replace(/[{}]/g, ''))} />
        </label>
      )}
      {listas.map((c) => (
        <fieldset key={c}>
          <legend>{c === 'paragrafos' ? 'Corpo do ofício' : 'Parágrafos acrescentados'}</legend>
          {(v[c] as string[]).map((t, i) => (
            <label key={i}>Parágrafo {i + 1}
              <textarea rows={4} defaultValue={t} onBlur={(e) => {
                const nova = [...(v[c] as string[])];
                nova[i] = e.target.value.replace(/[{}]/g, '');
                set(c, nova.filter((x) => x.trim()));
              }} />
            </label>
          ))}
          <button type="button" className="botao botao-link" onClick={() => set(c, [...(v[c] as string[]), 'Novo parágrafo.'])}>+ parágrafo</button>
        </fieldset>
      ))}
    </div>
  );
}
