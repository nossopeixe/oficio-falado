import { palavras, semAcento } from './texto';

const UNIDADES: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezesete: 17,
  dezessete: 17, dezoito: 18, dezenove: 19, primeiro: 1, primeira: 1,
};
const DEZENAS: Record<string, number> = {
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cincoenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
};
const CENTENAS: Record<string, number> = {
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400,
  quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700,
  setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
};

/** Converte número falado ou escrito (até 9999) em inteiro. "quatorze" → 14, "número 15" → 15. */
export function numero(fala: string): number | null {
  const digitos = fala.match(/\d+/);
  if (digitos) return Number(digitos[0]);
  return numeroPorExtenso(palavras(semAcento(fala)));
}

/** Lê a primeira sequência de palavras numéricas de uma lista de palavras (sem acento). */
export function numeroPorExtenso(ps: string[], inicio = 0): number | null {
  let total = 0;
  let atual = 0;
  let achou = false;
  for (let i = inicio; i < ps.length; i++) {
    const p = ps[i];
    if (p === 'e' && achou) continue;
    if (p in UNIDADES) { atual += UNIDADES[p]; achou = true; continue; }
    if (p in DEZENAS) { atual += DEZENAS[p]; achou = true; continue; }
    if (p in CENTENAS) { atual += CENTENAS[p]; achou = true; continue; }
    if (p === 'mil') { total += (atual || 1) * 1000; atual = 0; achou = true; continue; }
    if (achou) break; // terminou a sequência numérica
  }
  return achou ? total + atual : null;
}

const EXT_F = ['zero', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];

/** 3 → "três"; 2 → "duas" (concorda com substantivo feminino, ex.: reuniões). */
export function extensoFeminino(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error(`Número fora do intervalo do extenso: ${n}`);
  return EXT_F[n];
}
