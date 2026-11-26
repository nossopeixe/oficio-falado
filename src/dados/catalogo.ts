import type { CatalogoEntidades, CatalogoModelos, Entidade } from '../tipos';
import { gravar, ler } from './armazenamento';

const base = () => import.meta.env.BASE_URL;

export async function carregarModelos(): Promise<CatalogoModelos> {
  const r = await fetch(`${base()}modelos/modelos.json`);
  if (!r.ok) throw new Error('Não consegui carregar os modelos de ofício.');
  return r.json();
}

/** entidades.json do site, com as alterações feitas no modo técnico (guardadas no aparelho) por cima. */
export async function carregarEntidades(): Promise<CatalogoEntidades> {
  const r = await fetch(`${base()}modelos/entidades.json`);
  if (!r.ok) throw new Error('Não consegui carregar os dados da cooperativa.');
  const doSite = (await r.json()) as CatalogoEntidades;
  return mesclarEntidades(doSite, ler<Partial<CatalogoEntidades> | null>('entidades', null));
}

export function mesclarEntidades(doSite: CatalogoEntidades, local: Partial<CatalogoEntidades> | null): CatalogoEntidades {
  if (!local) return doSite;
  const porId = new Map<string, Entidade>(doSite.entidades.map((e) => [e.id, e]));
  for (const e of local.entidades ?? []) porId.set(e.id, e);
  return {
    ...doSite,
    faseAtual: local.faseAtual || doSite.faseAtual,
    entidadePadrao: local.entidadePadrao || doSite.entidadePadrao,
    entidades: [...porId.values()],
  };
}

export function salvarEntidadesLocais(cat: CatalogoEntidades): void {
  gravar('entidades', cat);
}

export function entidadeAtiva(cat: CatalogoEntidades): Entidade {
  return cat.entidades.find((e) => e.id === cat.entidadePadrao) ?? cat.entidades[0];
}
