import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import type { Valores } from '../tipos';

export const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Converte valores para o docxtemplater: números viram texto; listas ficam listas. */
function paraModelo(dados: Valores): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(dados)) out[k] = Array.isArray(v) ? v.map(String) : String(v);
  return out;
}

/**
 * Preenche um modelo .docx (bytes) com os dados. Lança erro se faltar qualquer campo:
 * nenhum ofício pode sair com campo vazio ou "undefined".
 */
export function preencher(modelo: ArrayBuffer | Uint8Array, dados: Valores, meta: { titulo: string; autor: string }): Uint8Array {
  const zip = new PizZip(modelo);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: (parte: { value?: string; module?: string }) => {
      throw new Error(`Campo sem valor no modelo: ${parte.value ?? '?'}`);
    },
  });
  doc.render(paraModelo(dados));
  const z = doc.getZip();
  const core = z.file('docProps/core.xml');
  if (core) {
    let xml = core.asText();
    xml = xml.replace(/<dc:title>[\s\S]*?<\/dc:title>/, '').replace('</cp:coreProperties>', `<dc:title>${esc(meta.titulo)}</dc:title></cp:coreProperties>`);
    xml = xml.replace(/<dc:creator>[\s\S]*?<\/dc:creator>/, `<dc:creator>${esc(meta.autor)}</dc:creator>`);
    z.file('docProps/core.xml', xml);
  }
  return z.generate({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Texto visível de um .docx (para testes e para a leitura em voz alta). */
export function textoDoDocx(bytes: Uint8Array | ArrayBuffer): string[] {
  const xml = new PizZip(bytes).file('word/document.xml')!.asText();
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)]
    .map((m) => [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>|<w:br\/>/g)].map((t) => (t[1] === undefined ? '\n' : t[1])).join(''))
    .map((t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"));
}

const cache = new Map<string, ArrayBuffer>();

export async function baixarModelo(arquivo: string): Promise<ArrayBuffer> {
  if (!cache.has(arquivo)) {
    const r = await fetch(`${import.meta.env.BASE_URL}modelos/${arquivo}`);
    if (!r.ok) throw new Error(`Não consegui abrir o modelo ${arquivo}.`);
    cache.set(arquivo, await r.arrayBuffer());
  }
  return cache.get(arquivo)!;
}
