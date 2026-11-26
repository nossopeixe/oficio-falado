import { numeroPorExtenso } from './numeros';
import { palavras, semAcento } from './texto';

export const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const MESES_SA = MESES.map(semAcento);

const iso = (a: number, m: number, d: number) =>
  `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

function valida(a: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Data de hoje no fuso do aparelho, em ISO (AAAA-MM-DD). */
export function hojeIso(agora = new Date()): string {
  return iso(agora.getFullYear(), agora.getMonth() + 1, agora.getDate());
}

function somarDias(isoData: string, dias: number): string {
  const [a, m, d] = isoData.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Data falada → ISO. Aceita "hoje", "amanhã", "dois de dezembro", "dia 2 de dezembro de 2026",
 * "02/12/2026", "primeiro de março". Sem ano: ano corrente, ou o próximo se a data já passou há mais de 2 meses.
 */
export function data(fala: string, agora = new Date()): string | null {
  const t = semAcento(fala.toLowerCase());
  const hoje = hojeIso(agora);
  if (/\bdepois de amanha\b/.test(t)) return somarDias(hoje, 2);
  if (/\bamanha\b/.test(t)) return somarDias(hoje, 1);
  if (/\bhoje\b/.test(t)) return hoje;

  const num = t.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2,4}))?/);
  if (num) {
    const d = Number(num[1]);
    const m = Number(num[2]);
    let a = num[3] ? Number(num[3]) : NaN;
    if (!Number.isNaN(a) && a < 100) a += 2000;
    return completar(d, m, Number.isNaN(a) ? null : a, agora);
  }

  const ps = palavras(t);
  const iMes = ps.findIndex((p) => MESES_SA.includes(p));
  if (iMes < 0) return null;
  const m = MESES_SA.indexOf(ps[iMes]) + 1;

  // dia: palavras/dígitos antes do mês (ignorando "dia" e "de")
  let iDia = iMes - 1;
  while (iDia >= 0 && ['de', 'do'].includes(ps[iDia])) iDia--;
  let inicioDia = iDia;
  while (inicioDia > 0 && !['dia', 'no', 'em', 'para', 'pra'].includes(ps[inicioDia - 1]) && inicioDia > iDia - 3) inicioDia--;
  let d: number | null = null;
  if (iDia >= 0) {
    if (/^\d+$/.test(ps[iDia])) d = Number(ps[iDia]);
    else d = numeroPorExtenso(ps.slice(inicioDia, iDia + 1));
  }
  if (d === null) return null;

  // ano: depois do mês
  let a: number | null = null;
  const resto = ps.slice(iMes + 1).filter((p) => p !== 'de');
  if (resto.length) a = /^\d{4}$/.test(resto[0]) ? Number(resto[0]) : numeroPorExtenso(resto);
  if (a !== null && a < 100) a += 2000;
  return completar(d, m, a, agora);
}

function completar(d: number, m: number, a: number | null, agora: Date): string | null {
  if (a === null) {
    a = agora.getFullYear();
    const limite = new Date(agora.getFullYear(), agora.getMonth() - 2, agora.getDate());
    if (new Date(a, m - 1, d) < limite) a += 1;
  }
  return valida(a, m, d) ? iso(a, m, d) : null;
}

/** "2026-12-02" → "2 de dezembro de 2026"; dia 1 → "1º de …" (padrão da redação oficial). */
export function dataExtenso(isoData: string): string {
  const [a, m, d] = isoData.split('-').map(Number);
  if (!a || !m || !d) throw new Error(`Data inválida: ${isoData}`);
  return `${d === 1 ? '1º' : d} de ${MESES[m - 1]} de ${a}`;
}
