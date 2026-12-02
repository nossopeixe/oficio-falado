import { semAcento } from '../normalizar/texto';
import type { CatalogoEntidades, CatalogoModelos, Entidade, Municipio } from '../tipos';
import { gravar, ler } from './armazenamento';

const base = () => import.meta.env.BASE_URL;

/** URL opcional de um catálogo de cooperativas mantido fora do app (ex.: exportado do Painel PGTRs). */
const URL_EXTERNA = (import.meta.env.VITE_ENTIDADES_URL as string | undefined) ?? '';

export async function carregarModelos(): Promise<CatalogoModelos> {
  const r = await fetch(`${base()}modelos/modelos.json`);
  if (!r.ok) throw new Error('Não consegui carregar os modelos de ofício.');
  return r.json();
}

/**
 * Municípios e cooperativas: entidades.json do site, + catálogo externo (se configurado),
 * + o que foi criado ou corrigido neste celular (por fala ou no modo técnico), nessa ordem.
 */
export async function carregarEntidades(): Promise<CatalogoEntidades> {
  const r = await fetch(`${base()}modelos/entidades.json`);
  if (!r.ok) throw new Error('Não consegui carregar a lista de cooperativas.');
  let cat = normalizarCatalogo((await r.json()) as CatalogoEntidades);
  if (URL_EXTERNA) {
    try {
      const ext = await fetch(URL_EXTERNA, { cache: 'no-cache' });
      if (ext.ok) cat = mesclarEntidades(cat, (await ext.json()) as Partial<CatalogoEntidades>);
    } catch { /* sem internet ou fonte fora do ar: segue com a lista do app */ }
  }
  return mesclarEntidades(cat, ler<Partial<CatalogoEntidades> | null>('entidades', null));
}

/** Aceita o formato antigo (versão 1, uma cooperativa com "municipio" em texto). */
export function normalizarCatalogo(c: CatalogoEntidades): CatalogoEntidades {
  const municipios = c.municipios ?? [];
  const entidades = (c.entidades ?? []).map((e) => {
    if (e.municipios?.length || !e.municipio) return e;
    const m = municipios.find((x) => semAcento(x.nome.toLowerCase()) === semAcento(e.municipio!.toLowerCase()));
    return { ...e, municipios: m ? [m.id] : [] };
  });
  return { ...c, municipios, entidades };
}

export function mesclarEntidades(base: CatalogoEntidades, extra: Partial<CatalogoEntidades> | null): CatalogoEntidades {
  if (!extra) return base;
  const porId = new Map<string, Entidade>(base.entidades.map((e) => [e.id, e]));
  for (const e of extra.entidades ?? []) porId.set(e.id, { ...porId.get(e.id), ...e });
  const munPorId = new Map<string, Municipio>(base.municipios.map((m) => [m.id, m]));
  for (const m of extra.municipios ?? []) munPorId.set(m.id, { ...munPorId.get(m.id), ...m });
  return normalizarCatalogo({
    ...base,
    faseAtual: extra.faseAtual || base.faseAtual,
    entidadePadrao: extra.entidadePadrao || base.entidadePadrao,
    municipios: [...munPorId.values()],
    entidades: [...porId.values()],
  });
}

/** Guarda neste celular uma cooperativa criada ou corrigida (mantém as outras alterações locais). */
export function salvarEntidadeLocal(e: Entidade): void {
  const local = ler<Partial<CatalogoEntidades>>('entidades', {});
  const lista = (local.entidades ?? []).filter((x) => x.id !== e.id);
  gravar('entidades', { ...local, entidades: [...lista, e] });
}

export function salvarEntidadesLocais(cat: CatalogoEntidades): void {
  gravar('entidades', cat);
}

export const entidadesDoMunicipio = (cat: CatalogoEntidades, municipioId: string) =>
  cat.entidades.filter((e) => e.municipios?.includes(municipioId));

/** Nome curto para mostrar e falar: a sigla, ou o nome. */
export const rotuloEntidade = (e: Entidade) => e.sigla || e.nome || 'Cooperativa';

// ——— Reconhecer pela fala ———
const chave = (s: string) => semAcento(s.toLowerCase()).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** "búzios", "São João", "campos dos goitacazes" → município. */
export function municipioPelaFala(fala: string, municipios: Municipio[]): Municipio | null {
  const t = ` ${chave(fala)} `;
  // nomes completos primeiro (evita "cabo" de Arraial do Cabo casar com Cabo Frio)
  const completos = [...municipios].sort((a, b) => b.nome.length - a.nome.length);
  for (const m of completos) if (t.includes(` ${chave(m.nome)} `)) return m;
  for (const m of completos) for (const f of m.falado ?? []) if (t.includes(` ${chave(f)} `)) return m;
  return null;
}

/** "a coopacaf", "cooperativa dos maricultores ressurgência", "outra" → cooperativa (null = não achou). */
export function entidadePelaFala(fala: string, entidades: Entidade[]): Entidade | null {
  const t = ` ${chave(fala)} `;
  for (const e of entidades) if (e.sigla && t.includes(` ${chave(e.sigla)} `)) return e;
  // sigla falada aos pedaços ("co o pe mar" → coopemar)
  const junto = t.replace(/ /g, '');
  const porSigla = entidades.filter((e) => e.sigla.length >= 5 && junto.includes(chave(e.sigla).replace(/ /g, '')));
  if (porSigla.length === 1) return porSigla[0];
  // só a parte principal da sigla: "coopespa" (COOPESPA-SJB), "coopearte" (COOPEARTE 5ºDistrito)
  const principal = (e: Entidade) => chave(e.sigla).split(' ')[0];
  const porPrincipal = entidades.filter((e) => principal(e).length >= 5 && junto.includes(principal(e)));
  if (porPrincipal.length === 1) return porPrincipal[0];
  // por palavras marcantes do nome: só contam as que aparecem em uma única cooperativa da lista
  const vazias = new Set(['cooperativa', 'associacao', 'colonia', 'de', 'da', 'do', 'dos', 'das', 'e']);
  const palavrasDe = (e: Entidade) => [...new Set(chave(e.nome).split(' ').filter((p) => p.length > 3 && !vazias.has(p)))];
  const frequencia = new Map<string, number>();
  for (const e of entidades) for (const p of palavrasDe(e)) frequencia.set(p, (frequencia.get(p) ?? 0) + 1);
  const placar = entidades
    .map((e) => ({ e, pontos: palavrasDe(e).filter((p) => frequencia.get(p) === 1 && t.includes(` ${p} `)).length }))
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos);
  if (!placar.length) return null;
  if (placar.length > 1 && placar[1].pontos === placar[0].pontos) return null; // empate: melhor perguntar de novo
  return placar[0].e;
}

export const querOutra = (fala: string) => /\b(outra|outro|nao (esta|ta) (ai|na lista)|nenhuma|diferente)\b/.test(chave(fala));
