// Comandos de voz para encerrar a fala ("terminei", "finalizei"...) e junção dos resultados do reconhecimento.
import { semAcento } from '../normalizar/texto';

/** O que o app fala para ensinar a pessoa a terminar. */
export const INSTRUCAO_FIM = 'É só tocar no microfone e falar. Quando acabar, diga: terminei. Ou toque no botão verde.';
export const INSTRUCAO_FIM_TELA = 'Quando acabar, diga “terminei” ou toque em Terminei';

// Frases de encerramento aceitas no FIM da fala (sem acento, minúsculas).
// Só formas que dificilmente são conteúdo do ofício ("acabou", "termina", "fim" ficaram de fora:
// "o peixe acabou" não pode encerrar a gravação nem perder a palavra).
const COMANDOS = [
  'terminei', 'pode terminar', 'finalizei', 'finalizar', 'pode finalizar', 'finalizado', 'acabei',
  'e so isso', 'so isso',
];
const RE_FIM = new RegExp(
  `(?:^|[\\s,.;!?])(?:(?:pronto|ok|ta|entao|e)[\\s,.]+)?(?:${COMANDOS.map((c) => c.replace(/ /g, '[\\s,]+')).join('|')})[\\s.!?]*$`,
);

/** A fala termina com um comando de encerramento? */
export function temComandoFim(texto: string): boolean {
  return RE_FIM.test(semAcento(texto.toLowerCase()).trim());
}

/** Tira o comando de encerramento do fim do texto ("…cabo frio, terminei." → "…cabo frio"). */
export function semComandoFim(texto: string): string {
  const t = texto.trim();
  const m = RE_FIM.exec(semAcento(t.toLowerCase()));
  if (!m) return t;
  // semAcento preserva o tamanho do texto em pt-BR (só remove marcas combinantes de letras pré-compostas)
  const corte = semAcento(t.toLowerCase()).length === t.length ? m.index : t.length;
  return t.slice(0, corte).replace(/[\s,;:]+$/, '').trim();
}

/**
 * Junta os resultados finais de uma sessão de reconhecimento.
 * No Chrome para Android, o modo contínuo às vezes devolve o texto acumulado em resultados
 * separados ("quero", "quero pedir", "quero pedir a rampa"): nesse caso fica só o mais completo.
 */
export function juntarResultados(trechos: string[]): string {
  const out: string[] = [];
  for (const bruto of trechos) {
    const t = bruto.trim();
    if (!t) continue;
    const ant = out[out.length - 1];
    if (ant !== undefined) {
      const a = ant.toLowerCase();
      const b = t.toLowerCase();
      if (b.startsWith(a)) { out[out.length - 1] = t; continue; } // cumulativo: substitui
      if (a.startsWith(b) || a.endsWith(b)) continue; // repetido
    }
    out.push(t);
  }
  return out.join(' ');
}
