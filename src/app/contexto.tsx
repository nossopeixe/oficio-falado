import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { gravar, ler } from '../dados/armazenamento';
import { carregarEntidades, carregarModelos, salvarEntidadeLocal, salvarEntidadesLocais } from '../dados/catalogo';
import { apagarRascunho, gravarRascunho, lerRascunho } from '../dados/historico';
import { montarDados, valoresIniciais } from '../fluxo/dados';
import { iniciar, type EstadoFluxo } from '../fluxo/motor';
import { hojeIso } from '../normalizar';
import type { CatalogoEntidades, CatalogoModelos, Entidade, Modelo, Municipio, Valores } from '../tipos';

export interface Selecao {
  municipioId?: string;
  entidadeId?: string;
}

interface Contexto {
  cat: CatalogoModelos;
  ents: CatalogoEntidades;
  selecao: Selecao;
  /** Cooperativa do ofício em andamento (ou a escolhida, antes de começar). */
  entidade: Entidade | null;
  municipio: Municipio | undefined;
  estado: EstadoFluxo | null;
  modelo: Modelo | null;
  dados: Valores | null; // dados completos do ofício em andamento
  rascunho: EstadoFluxo | null;
  modoTecnico: boolean;
  setModoTecnico: (v: boolean) => void;
  escolherMunicipio: (id: string) => void;
  escolherEntidade: (id: string) => void;
  salvarEntidade: (e: Entidade) => void;
  comecar: (modeloId: string, jaFalados?: Valores) => void;
  continuarRascunho: () => void;
  descartarRascunho: () => void;
  atualizar: (e: EstadoFluxo) => void;
  encerrar: () => void;
  salvarEntidades: (c: CatalogoEntidades) => void;
}

const Ctx = createContext<Contexto | null>(null);

export function useApp(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fora do provedor');
  return c;
}

export function ProvedorApp({ children, carregando, falha }: { children: ReactNode; carregando: ReactNode; falha: (m: string) => ReactNode }) {
  const [cat, setCat] = useState<CatalogoModelos | null>(null);
  const [ents, setEnts] = useState<CatalogoEntidades | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoFluxo | null>(null);
  const [rascunho, setRascunho] = useState<EstadoFluxo | null>(() => lerRascunho());
  const [modoTecnico, setModoTecnico] = useState(false);
  const [selecao, setSelecao] = useState<Selecao>(() => ler<Selecao>('selecao', {}));

  useEffect(() => {
    Promise.all([carregarModelos(), carregarEntidades()])
      .then(([c, e]) => { setCat(c); setEnts(e); })
      .catch((e: Error) => setErro(e.message));
  }, []);

  const mudarSelecao = useCallback((s: Selecao) => { setSelecao(s); gravar('selecao', s); }, []);

  const entidadeId = estado?.entidadeId ?? selecao.entidadeId;
  const municipioId = estado?.municipioId ?? selecao.municipioId;
  const entidade = useMemo(() => ents?.entidades.find((e) => e.id === entidadeId) ?? null, [ents, entidadeId]);
  const municipio = useMemo(
    () => ents?.municipios.find((m) => m.id === (municipioId ?? entidade?.municipios?.[0])),
    [ents, municipioId, entidade],
  );
  const modelo = useMemo(() => (cat && estado ? cat.modelos.find((m) => m.id === estado.modeloId) ?? null : null), [cat, estado]);
  const dados = useMemo(
    () => (modelo && entidade && ents && estado ? montarDados(modelo, entidade, municipio, ents.faseAtual, estado.valores) : null),
    [modelo, entidade, municipio, ents, estado],
  );

  const atualizar = useCallback((e: EstadoFluxo) => { setEstado(e); gravarRascunho(e); }, []);

  const comecar = useCallback((modeloId: string, jaFalados: Valores = {}) => {
    if (!cat || !entidade) return;
    const m = cat.modelos.find((x) => x.id === modeloId)!;
    const e = iniciar(m, cat, { ...valoresIniciais(m, cat, entidade, hojeIso()), ...jaFalados }, { entidadeId: entidade.id, municipioId: municipio?.id });
    apagarRascunho();
    setRascunho(null);
    atualizar(e);
  }, [cat, entidade, municipio, atualizar]);

  const salvarEntidade = useCallback((e: Entidade) => {
    salvarEntidadeLocal(e);
    setEnts((c) => (c ? { ...c, entidades: [...c.entidades.filter((x) => x.id !== e.id), e] } : c));
  }, []);

  const valor: Contexto | null = cat && ents ? {
    cat, ents, selecao, entidade, municipio, estado, modelo, dados, rascunho, modoTecnico, setModoTecnico,
    escolherMunicipio: (id) => mudarSelecao({ municipioId: id, entidadeId: selecao.municipioId === id ? selecao.entidadeId : undefined }),
    escolherEntidade: (id) => mudarSelecao({ ...selecao, entidadeId: id }),
    salvarEntidade,
    comecar,
    continuarRascunho: () => { if (rascunho) { setEstado(rascunho); setRascunho(null); } },
    descartarRascunho: () => { apagarRascunho(); setRascunho(null); },
    atualizar,
    encerrar: () => { setEstado(null); apagarRascunho(); },
    salvarEntidades: (c) => { salvarEntidadesLocais(c); setEnts(c); },
  } : null;

  if (erro) return <>{falha(erro)}</>;
  if (!valor) return <>{carregando}</>;
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
