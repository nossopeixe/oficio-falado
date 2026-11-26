import PizZip from 'pizzip';
import { docxParaPdfmake } from './docxParaPdf';

// O PDF nasce do .docx JÁ PREENCHIDO (fonte única): ver PROMPT_MESTRE, seção 11.
// pdfmake e as fontes (~1,6 MB) são carregados só na primeira vez que alguém gera um PDF.

const ARQUIVOS_FONTE = {
  normal: 'LiberationSans-Regular.ttf',
  bold: 'LiberationSans-Bold.ttf',
  italics: 'LiberationSans-Italic.ttf',
  bolditalics: 'LiberationSans-BoldItalic.ttf',
};

let vfsPromessa: Promise<Record<string, string>> | null = null;

function paraBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function carregarFontes(): Promise<Record<string, string>> {
  vfsPromessa ??= Promise.all(
    Object.values(ARQUIVOS_FONTE).map(async (nome) => {
      const r = await fetch(`${import.meta.env.BASE_URL}fonts/${nome}`);
      if (!r.ok) throw new Error('Não consegui carregar a fonte do PDF.');
      return [nome, paraBase64(await r.arrayBuffer())] as const;
    }),
  ).then(Object.fromEntries);
  vfsPromessa.catch(() => { vfsPromessa = null; });
  return vfsPromessa;
}

export async function docxParaPdf(docx: Uint8Array, meta: { titulo: string; autor: string }): Promise<Blob> {
  const [{ default: pdfMake }, vfs] = await Promise.all([import('pdfmake/build/pdfmake'), carregarFontes()]);
  const zip = new PizZip(docx);
  const def = docxParaPdfmake(
    zip.file('word/document.xml')!.asText(),
    zip.file('word/styles.xml')?.asText() ?? null,
    new DOMParser(),
    'Arial',
  );
  def.info = { title: meta.titulo, author: meta.autor, creator: 'Ofício Falado', producer: 'Ofício Falado' };
  return new Promise((resolve, reject) => {
    try {
      // pdfmake 0.2: createPdf(definição, layouts, fontes, vfs)
      (pdfMake as unknown as {
        createPdf: (d: unknown, l?: unknown, f?: unknown, v?: unknown) => { getBlob: (cb: (b: Blob) => void) => void };
      })
        .createPdf(def, undefined, { Arial: ARQUIVOS_FONTE }, vfs)
        .getBlob(resolve);
    } catch (e) {
      reject(e);
    }
  });
}
