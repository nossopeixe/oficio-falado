// localStorage com proteção: pode estar cheio, bloqueado ou indisponível (modo anônimo antigo, WebView).
const PREFIXO = 'oficio-falado:';

export function ler<T>(chave: string, padrao: T): T {
  try {
    const bruto = globalThis.localStorage?.getItem(PREFIXO + chave);
    return bruto ? (JSON.parse(bruto) as T) : padrao;
  } catch {
    return padrao;
  }
}

export function gravar(chave: string, valor: unknown): boolean {
  try {
    globalThis.localStorage?.setItem(PREFIXO + chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

export function apagar(chave: string): void {
  try {
    globalThis.localStorage?.removeItem(PREFIXO + chave);
  } catch {
    /* sem armazenamento: nada a apagar */
  }
}
