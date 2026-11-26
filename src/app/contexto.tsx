import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { carregarEntidades, carregarModelos, entidadeAtiva, salvarEntidadesLocais } from '../dados/catalogo';
import { apagarRascunho, gravarRascunho, lerRascunho } from '../dados/historico';
import { proximoNumero } from '../dados/numeracao';
import { montarDados } from '../fluxo/dados';
import { iniciar, type EstadoFluxo } from '../fluxo/motor';
import { hojeIso } from '../normalizar';
import type { CatalogoEntidades, CatalogoModelos, Entidade, Modelo, Valores } from '../tipos';

interface Contexto {
  cat: CatalogoModelos;
  ents: CatalogoEntidades;
  entidade: Entidade;
  estado: EstadoFluxo | null;
  modelo: Modelo | null;
  dados: Valores | null; // dados completos do ofício em andamento
  rascunho: EstadoFluxo | null;
  modoTecnico: boolean;
  setModoTecnico: (v: boolean) => void;
  comecar: (modeloId: string) => void;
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

  useEffect(() => {
    Promise.all([carregarModelos(), carregarEntidades()])
      .then(([c, e]) => { setCat(c); setEnts(e); })
      .catch((e: Error) => setErro(e.message));
  }, []);

  const entidade = useMemo(() => (ents ? entidadeAtiva(ents) : null), [ents]);
  const modelo = useMemo(() => (cat && estado ? cat.modelos.find((m) => m.id === estado.modeloId) ?? null : null), [cat, estado]);
  const dados = useMemo(
    () => (modelo && entidade && ents && estado ? montarDados(modelo, entidade, ents.faseAtual, estado.valores) : null),
    [modelo, entidade, ents, estado],
  );

  const atualizar = useCallback((e: EstadoFluxo) => { setEstado(e); gravarRascunho(e); }, []);

  const comecar = useCallback((modeloId: string) => {
    if (!cat || !entidade) return;
    const m = cat.modelos.find((x) => x.id === modeloId)!;
    const ano = new Date().getFullYear();
    const sig = entidade.signatarios.find((s) => s.padrao) ?? entidade.signatarios[0];
    const e = iniciar(m, cat, {
      numero: String(proximoNumero(entidade, ano)),
      ano: String(ano),
      data_iso: hojeIso(),
      signatario_nome: sig?.nome ?? '',
      signatario_cargo: sig?.cargo ?? '',
    });
    apagarRascunho();
    setRascunho(null);
    atualizar(e);
  }, [cat, entidade, atualizar]);

  const valor: Contexto | null = cat && ents && entidade ? {
    cat, ents, entidade, estado, modelo, dados, rascunho, modoTecnico, setModoTecnico,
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
