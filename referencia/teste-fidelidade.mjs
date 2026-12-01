// referencia/teste-fidelidade.mjs
// Preenche os 3 modelos com dados de exemplo, gera .docx (docxtemplater) e .pdf (pdfmake via docxParaPdf),
// confere que não sobrou tag e informa o número de páginas. Saída padrão: ./exemplos
// Rodar na raiz do repositório:  npm i -D docxtemplater pizzip pdfmake@0.2 @xmldom/xmldom
//                                node referencia/teste-fidelidade.mjs [pasta_saida]
import fs from 'node:fs';
import path from 'node:path';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { DOMParser } from '@xmldom/xmldom';
import PdfPrinter from 'pdfmake/src/printer.js';
import { fileURLToPath } from 'node:url';
import { docxParaPdfmake } from './docxParaPdf.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELOS = path.join(RAIZ, 'public/modelos');
const FONTES = path.join(RAIZ, 'public/fonts');
const SAIDA = path.resolve(process.argv[2] || path.join(RAIZ, 'exemplos'));
fs.mkdirSync(SAIDA, { recursive: true });

const entidade = {
  entidade_nome: 'Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio',
  entidade_nome_maiusculo: 'COOPERATIVA DE PESCADORES ARTESANAIS E FAMILIARES DE CABO FRIO',
  entidade_sigla: 'COOPACAF',
  entidade_cabecalho: 'COOPERATIVA DE PESCADORES ARTESANAIS E FAMILIARES DE CABO FRIO (COOPACAF)',
  entidade_nome_sigla: 'Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio – COOPACAF',
  entidade_curta: 'COOPACAF',
  entidade_tipo: 'Cooperativa',
  entidade_artigo: 'A',
  entidade_prep: 'da',
  entidade_cnpj: '47.664.322/0001-07',
  entidade_endereco: 'Avenida Nilo Peçanha, 73, Loja 11, Centro – Cabo Frio/RJ – CEP 28930-000',
  municipio: 'Cabo Frio',
  municipio_uf: 'Cabo Frio/RJ',
  cidade: 'Cabo Frio',
  // Sem nome pré-cadastrado: quem assina é perguntado a cada ofício (pode ficar em branco).
  signatario_nome: '',
  signatario_linha: 'Presidente da Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio (COOPACAF)',
  fase: '4ª Fase',
  ano: '2026',
  data_extenso: '2 de dezembro de 2026',
  vocativo: 'Prezados(as) Senhores(as),',
};

const casos = {
  oficio_petrobras_gt: {
    ...entidade, numero: 'XX',
    destinatario: 'Petróleo Brasileiro S.A. – PETROBRAS\nÀ Gerência responsável pelo acompanhamento do PEA Pescarte',
    ac: '',
    assunto: 'Solicitação de participação presencial nas reuniões do Grupo de Trabalho – 4ª Fase do PEA Pescarte.',
    qtd_reunioes_extenso: 'três',
    paragrafos_extras: [],
  },
  oficio_contadora_ago: {
    ...entidade, numero: 'XX', vocativo: 'Prezados(as),',
    signatario_linha: 'Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio (COOPACAF)', // sem cargo
    destinatario: 'PERES & FERNANDES SOLUÇÕES EMPRESARIAIS LTDA.',
    destinatario_empresa: 'PERES & FERNANDES SOLUÇÕES EMPRESARIAIS LTDA.',
    ac: 'Gizelle Maria Peres Siqueira Fernandes',
    assunto: 'Solicitação de participação presencial nas Assembleias Gerais Ordinárias da COOPACAF – 4ª Fase do PEA Pescarte.',
    paragrafos_extras: ['Ressalta-se que muitos cooperados têm dúvidas recorrentes sobre a prestação de contas anual, razão pela qual a presença da contabilidade nas assembleias é considerada essencial pela diretoria.'],
  },
  oficio_livre: {
    ...entidade, numero: 'XX', signatario_nome: 'Ana dos Santos', signatario_linha: 'Secretária da Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio (COOPACAF)',
    destinatario: 'Secretaria Municipal de Agricultura, Pecuária e Pesca de Cabo Frio',
    ac: 'Secretário(a) Municipal',
    assunto: 'Solicitação de manutenção da rampa de embarque do Canal do Itajuru.',
    paragrafos: [
      'A Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio – COOPACAF, por meio de sua representação legal, vem, respeitosamente, solicitar a manutenção da rampa de embarque e desembarque utilizada pelos pescadores artesanais no Canal do Itajuru.',
      'A estrutura apresenta rachaduras e acúmulo de areia, o que dificulta a saída e a chegada das embarcações e expõe os pescadores a risco de acidentes, sobretudo nos horários de maré baixa.',
      'Diante do exposto, solicita-se a apreciação do presente pedido e a realização de vistoria técnica no local, com a adoção das providências cabíveis.',
    ],
  },
};

const fontes = {
  Arial: {
    normal: path.join(FONTES, 'LiberationSans-Regular.ttf'),
    bold: path.join(FONTES, 'LiberationSans-Bold.ttf'),
    italics: path.join(FONTES, 'LiberationSans-Italic.ttf'),
    bolditalics: path.join(FONTES, 'LiberationSans-BoldItalic.ttf'),
  },
};
const printer = new PdfPrinter(fontes);

for (const [nome, dados] of Object.entries(casos)) {
  const zip = new PizZip(fs.readFileSync(path.join(MODELOS, nome + '.docx')));
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: (parte) => { throw new Error('Campo sem valor: ' + parte.value); },
  });
  doc.render(dados);
  const buf = doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(path.join(SAIDA, nome + '_preenchido.docx'), buf);

  const z2 = new PizZip(buf);
  const xml = z2.file('word/document.xml').asText();
  const textoXml = (xml.match(/<w:t[^>]*>[^<]*<\/w:t>/g) || []).join('');
  if (/[{}]|undefined|null/.test(textoXml)) throw new Error(nome + ': sobrou tag ou valor vazio no .docx');

  const def = docxParaPdfmake(xml, z2.file('word/styles.xml').asText(), new DOMParser());
  def.info = { title: dados.assunto, author: dados.entidade_sigla, creator: 'Ofício Falado' };
  const pdf = printer.createPdfKitDocument(def, { bufferPages: true });
  pdf.pipe(fs.createWriteStream(path.join(SAIDA, nome + '_preenchido.pdf')));
  const paginas = pdf.bufferedPageRange().count;
  pdf.end();
  console.log(`ok ${nome}: ${paginas} página(s)`);
  if (paginas !== 1) console.warn(`ATENÇÃO ${nome}: esperado 1 página`);
}
