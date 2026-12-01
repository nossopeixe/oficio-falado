// Confere modelos .docx × modelos.json: toda tag tem origem e todo campo de pergunta é usado.
// Roda no CI (npm run validar-modelos). Ver PROMPT_MESTRE, seção 16.3.
import fs from 'node:fs';
import path from 'node:path';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = path.join(RAIZ, 'public/modelos');
const cat = JSON.parse(fs.readFileSync(path.join(DIR, 'modelos.json'), 'utf8'));
const ents = JSON.parse(fs.readFileSync(path.join(DIR, 'entidades.json'), 'utf8'));

// Preenchidos pelo app (entidade, número "XX", ano) — não são perguntados.
const DA_ENTIDADE = [
  'entidade_nome', 'entidade_nome_maiusculo', 'entidade_sigla', 'entidade_tipo', 'entidade_artigo', 'entidade_prep',
  'entidade_cnpj', 'entidade_endereco', 'entidade_cabecalho', 'entidade_nome_sigla', 'entidade_com_sigla', 'entidade_curta',
  'municipio', 'municipio_uf', 'cidade', 'fase', 'numero', 'ano',
];
const DERIVADOS_FIXOS = { data_iso: ['data_extenso'], signatario_cargo: ['signatario_linha'] };

function camposDe(perguntas, fornece = new Set(), usa = new Map()) {
  for (const p of perguntas) {
    const campos = p.campo ? [p.campo] : p.campos ?? [];
    for (const c of campos) {
      fornece.add(c);
      const viaDerivar = Object.keys(p.derivar ?? {});
      usa.set(c, [c, ...viaDerivar, ...(DERIVADOS_FIXOS[c] ?? [])]);
      viaDerivar.forEach((d) => fornece.add(d));
      (DERIVADOS_FIXOS[c] ?? []).forEach((d) => fornece.add(d));
    }
    if (p.tipo === 'relatoLivre' && p.modoIA === 'oficioCompleto') { fornece.add('assunto'); }
    if (p.seNao) camposDe(p.seNao, fornece, usa);
  }
  return { fornece, usa };
}

let erros = 0;
const comuns = camposDe(cat.perguntasComuns);
if (!ents.entidades?.length) { console.error('entidades.json sem entidades'); erros++; }

for (const m of cat.modelos) {
  const arq = path.join(DIR, m.arquivo);
  if (!fs.existsSync(arq)) { console.error(`✗ ${m.id}: arquivo ${m.arquivo} não existe`); erros++; continue; }
  const zip = new PizZip(fs.readFileSync(arq));
  let doc;
  try {
    doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true }); // compila: acusa tag quebrada
  } catch (e) {
    const detalhes = e.properties?.errors?.map((x) => x.properties?.explanation).join('; ') ?? e.message;
    console.error(`✗ ${m.id}: modelo com tag malformada — ${detalhes}`); erros++; continue;
  }
  // Tags pelo texto de cada parágrafo (o Word pode partir uma tag em vários pedaços).
  const xml = zip.file('word/document.xml').asText();
  const texto = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)]
    .map((p) => [...p[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('')).join('\n');
  const tags = new Set([...texto.matchAll(/\{[#/^]?([\w.]+)\}/g)].map((t) => t[1]).filter((t) => t !== '.'));

  const { fornece, usa } = camposDe(m.perguntas);
  const origem = new Set([...DA_ENTIDADE, ...Object.keys(m.fixos), ...fornece, ...comuns.fornece]);
  const semOrigem = [...tags].filter((t) => !origem.has(t));
  const naoUsados = [...usa.entries()].filter(([, alvos]) => !alvos.some((a) => tags.has(a))).map(([c]) => c);
  const fixosNaoUsados = Object.keys(m.fixos).filter((f) => !tags.has(f) && !Object.values(m.fixos).some((v) => v.includes(`{${f}}`)));

  if (semOrigem.length) { console.error(`✗ ${m.id}: tags sem origem: ${semOrigem.join(', ')}`); erros++; }
  if (naoUsados.length) { console.error(`✗ ${m.id}: campos perguntados que o modelo não usa: ${naoUsados.join(', ')}`); erros++; }
  if (fixosNaoUsados.length) { console.error(`✗ ${m.id}: fixos que o modelo não usa: ${fixosNaoUsados.join(', ')}`); erros++; }
  if (!semOrigem.length && !naoUsados.length && !fixosNaoUsados.length) console.log(`✓ ${m.id} (${tags.size} tags)`);
  void doc;
}

if (erros) { console.error(`\n${erros} problema(s) nos modelos.`); process.exit(1); }
console.log('\nModelos OK.');
