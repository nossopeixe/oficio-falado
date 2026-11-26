export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Palavras em minúsculas, sem pontuação (mantém acentos). */
export const palavras = (s: string) =>
  s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Remove chaves para que nada dito pela pessoa vire tag de modelo. */
export const limparChaves = (s: string) => s.replace(/[{}]/g, '').trim();

export const espacos = (s: string) => s.replace(/\s+/g, ' ').trim();
