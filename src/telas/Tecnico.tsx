import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { gravar, ler } from '../dados/armazenamento';
import { apagarHistorico, listarHistorico, type ItemHistorico } from '../dados/historico';
import { cnpjValido, mascararCnpj } from '../normalizar/cnpj';
import { apiUrl, saudeIA } from '../redacao/cliente';
import type { CatalogoEntidades, Entidade } from '../tipos';
import { falar, preferenciasVoz, vozesPtBr, type PreferenciasVoz } from '../voz/falar';
import { temWebSpeech, temWhisper } from '../voz/ouvir';
import { Topo } from '../ui/componentes';
import { BotaoMicrofone, useEscuta } from '../ui/Microfone';

// PIN de 4 dígitos só evita mudança acidental — não é segurança forte (PROMPT_MESTRE, seção 12).
async function resumo(pin: string): Promise<string> {
  const dados = new TextEncoder().encode(`oficio-falado:${pin}`);
  if (globalThis.crypto?.subtle) {
    const h = await crypto.subtle.digest('SHA-256', dados);
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0;
  for (const b of dados) h = (h * 31 + b) | 0;
  return String(h);
}

export default function Tecnico() {
  const { modoTecnico, setModoTecnico } = useApp();
  const nav = useNavigate();
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [erro, setErro] = useState('');
  const salvo = ler<string | null>('pin', null);

  if (!modoTecnico) {
    const criando = !salvo;
    return (
      <main className="tela tela-tecnico">
        <Topo voltarPara="/" titulo="Modo técnico" />
        <h1 className="pergunta-titulo">{criando ? 'Crie um PIN de 4 números' : 'Digite o PIN'}</h1>
        <form className="formulario-tecnico" onSubmit={async (e) => {
          e.preventDefault();
          if (!/^\d{4}$/.test(pin)) return setErro('O PIN tem 4 números.');
          if (criando) {
            if (pin !== pin2) return setErro('Os dois PINs não são iguais.');
            gravar('pin', await resumo(pin));
            setModoTecnico(true);
          } else if ((await resumo(pin)) === salvo) setModoTecnico(true);
          else setErro('PIN errado.');
        }}>
          <label>PIN<input inputMode="numeric" pattern="\d{4}" maxLength={4} type="password" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus /></label>
          {criando && <label>Repita o PIN<input inputMode="numeric" pattern="\d{4}" maxLength={4} type="password" value={pin2} onChange={(e) => setPin2(e.target.value)} /></label>}
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button type="submit" className="botao botao-grande tom-principal"><span className="botao-titulo">Entrar</span></button>
        </form>
      </main>
    );
  }

  return (
    <main className="tela tela-tecnico">
      <Topo voltarPara="/" titulo="Modo técnico" />
      <p className="nota">Modo técnico ativo nesta sessão: na revisão aparece o botão “Editar texto”.</p>
      <SecaoEntidade />
      <SecaoVoz />
      <SecaoIA />
      <SecaoHistorico />
      <button type="button" className="botao botao-grande tom-claro" onClick={() => { setModoTecnico(false); nav('/'); }}>
        <span className="botao-titulo">Sair do modo técnico</span>
      </button>
    </main>
  );
}

const VAZIA: Entidade = { id: '', municipios: [], nome: '', sigla: '', tipo: 'Cooperativa', artigo: 'A', prep: 'da', cnpj: '', endereco: '' };

function SecaoEntidade() {
  const { ents, entidade, salvarEntidades } = useApp();
  const [e, setE] = useState<Entidade>(entidade ?? ents.entidades[0] ?? VAZIA);
  const [fase, setFase] = useState(ents.faseAtual);
  const [msg, setMsg] = useState('');
  const campo = (k: keyof Entidade, rotulo: string, extra?: Partial<React.InputHTMLAttributes<HTMLInputElement>>) => (
    <label>{rotulo}<input value={String(e[k] ?? '')} onChange={(x) => setE({ ...e, [k]: x.target.value })} {...extra} /></label>
  );
  const nomeMun = (id: string) => ents.municipios.find((m) => m.id === id)?.nome ?? id;

  const salvar = () => {
    if (e.cnpj && !cnpjValido(e.cnpj)) return setMsg('CNPJ inválido: confira os números (ou deixe em branco).');
    if (!e.nome.trim() && !e.sigla.trim()) return setMsg('Preencha o nome ou a sigla.');
    if (!e.municipios?.length) return setMsg('Marque pelo menos um município.');
    const id = e.id || `local-${(e.sigla || e.nome).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
    const salva = { ...e, id };
    const novo: CatalogoEntidades = { ...ents, faseAtual: fase, entidades: [...ents.entidades.filter((x) => x.id !== id), salva] };
    salvarEntidades(novo);
    setE(salva);
    setMsg('Salvo neste celular. Para valer em todos os celulares, exporte o JSON e troque o public/modelos/entidades.json do site.');
  };

  const exportar = () => {
    const blob = new Blob([JSON.stringify({ ...ents, faseAtual: fase, entidades: ents.entidades.map((x) => (x.id === e.id ? e : x)) }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'entidades.json';
    a.click();
  };

  const importar = async (arq: File) => {
    try {
      const c = JSON.parse(await arq.text()) as CatalogoEntidades;
      if (!Array.isArray(c.entidades) || !c.entidades.length) throw new Error();
      salvarEntidades({ ...ents, ...c, municipios: c.municipios?.length ? c.municipios : ents.municipios });
      setE(c.entidades[0]);
      if (c.faseAtual) setFase(c.faseAtual);
      setMsg('Importado.');
    } catch {
      setMsg('Arquivo inválido.');
    }
  };

  return (
    <section className="secao-tecnico">
      <h2>Cooperativas</h2>
      <label>Editar
        <select value={e.id} onChange={(x) => setE(x.target.value ? ents.entidades.find((y) => y.id === x.target.value)! : VAZIA)}>
          {ents.municipios.map((m) => (
            <optgroup key={m.id} label={m.nome}>
              {ents.entidades.filter((x) => x.municipios?.includes(m.id)).map((x) => (
                <option key={x.id} value={x.id}>{x.sigla || x.nome}{x.local ? ' (criada no celular)' : ''}</option>
              ))}
            </optgroup>
          ))}
          <option value="">+ Nova cooperativa</option>
        </select>
      </label>
      {campo('nome', 'Nome completo')}
      {campo('sigla', 'Sigla')}
      {campo('tipo', 'Tipo (Cooperativa, Colônia, Associação…)')}
      <div className="linha-campos">
        <label>Artigo<select value={e.artigo} onChange={(x) => setE({ ...e, artigo: x.target.value, prep: x.target.value === 'O' ? 'do' : 'da' })}><option>A</option><option>O</option></select></label>
        <label>CNPJ (opcional)<input value={e.cnpj} inputMode="numeric" onChange={(x) => setE({ ...e, cnpj: mascararCnpj(x.target.value) })} aria-invalid={Boolean(e.cnpj) && !cnpjValido(e.cnpj)} /></label>
      </div>
      {campo('endereco', 'Endereço completo (opcional, linha do cabeçalho)')}
      <fieldset>
        <legend>Municípios de atuação</legend>
        <div className="linha-campos">
          {ents.municipios.map((m) => (
            <label key={m.id} className="caixa">
              <input type="checkbox" checked={Boolean(e.municipios?.includes(m.id))} onChange={(x) => setE({
                ...e,
                municipios: x.target.checked ? [...(e.municipios ?? []), m.id] : (e.municipios ?? []).filter((id) => id !== m.id),
              })} /> {m.nome}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Contabilidade (sugerida no ofício à contabilidade)</legend>
        <label>Empresa<input value={e.contabilidade?.empresa ?? ''} onChange={(x) => setE({ ...e, contabilidade: { ...e.contabilidade, empresa: x.target.value } })} /></label>
        <label>Aos cuidados de<input value={e.contabilidade?.ac ?? ''} onChange={(x) => setE({ ...e, contabilidade: { empresa: e.contabilidade?.empresa ?? '', ac: x.target.value } })} /></label>
      </fieldset>
      {campo('cidadeDaAssinatura', 'Cidade na linha da data (se diferente do município)')}
      <label>Fase do PEA Pescarte<input value={fase} onChange={(x) => setFase(x.target.value)} /></label>
      <p className="nota">Atua em: {(e.municipios ?? []).map(nomeMun).join(', ') || '—'}. O número do ofício sai como XX e o app pergunta quem assina a cada ofício.</p>

      <div className="linha-acoes">
        <button type="button" className="botao botao-grande tom-sim" onClick={salvar}><span className="botao-titulo">Salvar</span></button>
        <button type="button" className="botao botao-link" onClick={exportar}>Exportar JSON</button>
        <label className="botao botao-link">Importar JSON<input type="file" accept="application/json" hidden onChange={(x) => x.target.files?.[0] && void importar(x.target.files[0])} /></label>
      </div>
      {msg && <p className="sucesso" role="status">{msg}</p>}
    </section>
  );
}

function SecaoVoz() {
  const [pref, setPref] = useState<PreferenciasVoz>(preferenciasVoz());
  const [vozes, setVozes] = useState(vozesPtBr());
  const escuta = useEscuta();
  useEffect(() => {
    const t = setTimeout(() => setVozes(vozesPtBr()), 800);
    return () => clearTimeout(t);
  }, []);
  const mudar = (p: Partial<PreferenciasVoz>) => { const n = { ...pref, ...p }; setPref(n); gravar('voz', n); };
  return (
    <section className="secao-tecnico">
      <h2>Voz</h2>
      {!vozes.length && <p className="erro">Este aparelho não tem voz em português do Brasil instalada. O texto continua aparecendo na tela.</p>}
      <label>Voz do aplicativo
        <select value={pref.vozURI ?? ''} onChange={(x) => mudar({ vozURI: x.target.value || undefined })}>
          <option value="">Automática</option>
          {vozes.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
        </select>
      </label>
      <label>Velocidade ({pref.velocidade.toFixed(2)})
        <input type="range" min={0.7} max={1.6} step={0.05} value={pref.velocidade} onChange={(x) => mudar({ velocidade: Number(x.target.value) })} />
      </label>
      <label className="caixa"><input type="checkbox" checked={pref.vozServidor} onChange={(x) => mudar({ vozServidor: x.target.checked })} /> Usar a voz natural do servidor, quando estiver ligada</label>
      <button type="button" className="botao botao-link" onClick={() => void falar('Oi! Eu sou a voz do Ofício Falado. Vou te ajudar a fazer o ofício da cooperativa.')}>Testar a voz</button>
      <label>Microfone (reconhecimento de fala)
        <select value={pref.motorEscuta} onChange={(x) => mudar({ motorEscuta: x.target.value as PreferenciasVoz['motorEscuta'] })}>
          <option value="auto">Automático</option>
          <option value="webspeech" disabled={!temWebSpeech()}>Do navegador {temWebSpeech() ? '' : '(indisponível)'}</option>
          <option value="whisper" disabled={!temWhisper()}>Whisper no servidor {temWhisper() ? '' : '(indisponível)'}</option>
          <option value="teclado">Só teclado</option>
        </select>
      </label>
      <BotaoMicrofone estado={escuta.estado} volume={escuta.volume} rotulo="Testar o microfone" aoTerminar={() => escuta.parar()}
        aoTocar={() => (escuta.estado === 'ouvindo' ? escuta.parar() : escuta.iniciar('curto', () => undefined))} />
      {escuta.parcial && <p className="transcricao">“{escuta.parcial}”</p>}
      {escuta.erro && <p className="erro">{escuta.erro}</p>}
    </section>
  );
}

function SecaoIA() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [url, setUrl] = useState(ler<string>('api', ''));
  const testar = () => { setOk(null); void saudeIA().then(setOk); };
  useEffect(testar, []);
  const atual = apiUrl();
  return (
    <section className="secao-tecnico">
      <h2>Inteligência artificial</h2>
      {!atual ? (
        <p>Desligada. Os modelos prontos funcionam; o “Outro pedido” usa o redator simples e pede revisão.</p>
      ) : (
        <p>Servidor: <code>{atual}</code> — {ok === null ? 'verificando…' : ok ? 'funcionando ✅' : 'sem resposta ❌ (o app usa o redator simples)'}</p>
      )}
      <label>Endereço da API neste celular (opcional; substitui o VITE_API_URL)
        <input type="url" inputMode="url" placeholder="https://oficio-falado-api.SUA_CONTA.workers.dev" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <button type="button" className="botao botao-link" onClick={() => { gravar('api', url.trim()); testar(); }}>Salvar e testar</button>
    </section>
  );
}

function SecaoHistorico() {
  const { atualizar } = useApp();
  const nav = useNavigate();
  const [lista, setLista] = useState<ItemHistorico[]>(listarHistorico());
  return (
    <section className="secao-tecnico">
      <h2>Histórico neste celular ({lista.length})</h2>
      {!lista.length && <p>Nenhum ofício ainda.</p>}
      <ul className="lista-historico">
        {lista.map((i) => (
          <li key={i.id}>
            <span><strong>{i.numero}/{i.ano}</strong> — {i.assunto || i.modeloId}<br /><small>{new Date(i.quando).toLocaleString('pt-BR')}</small></span>
            <button type="button" className="botao botao-link" onClick={() => { atualizar(i.estado); nav('/revisao'); }}>Abrir</button>
          </li>
        ))}
      </ul>
      {lista.length > 0 && <button type="button" className="botao botao-link" onClick={() => { apagarHistorico(); setLista([]); }}>Apagar tudo</button>}
    </section>
  );
}
