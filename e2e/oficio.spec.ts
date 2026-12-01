import fs from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';
import PizZip from 'pizzip';
import { dizer, falado, simularVoz } from './voz-simulada';

test.beforeEach(async ({ page }) => {
  await simularVoz(page);
  await page.goto('./');
});

const ler = async (d: Download) => fs.readFileSync((await d.path())!);

function textoDocx(buf: Buffer): string {
  const xml = new PizZip(buf).file('word/document.xml')!.asText();
  return [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(' ').replace(/&amp;/g, '&');
}

async function sim(page: Page) {
  await page.getByRole('button', { name: /^Sim/ }).click();
}

const agora = new Date();
const HOJE = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
const mic = (page: Page) => page.getByRole('button', { name: /Tocar para falar|Toque para falar/ });

/** Data, quem assina (nome e cargo, opcionais) e revisão. */
async function terminarComuns(page: Page, assinante: { nome?: string; cargo?: string } = {}) {
  await expect(page.locator('.valor-destaque')).toContainText('Cabo Frio,');
  await sim(page); // data
  for (const [titulo, valor] of [['Quem vai assinar?', assinante.nome], ['Qual o cargo?', assinante.cargo]] as const) {
    await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
    if (valor) {
      await dizer(page, `${valor}, terminei`);
      await mic(page).click();
      await expect(page.locator('.valor-destaque')).toBeVisible();
      await sim(page);
    } else {
      await page.getByRole('button', { name: /Pular \(fica em branco\)/ }).click();
    }
  }
  await expect(page.getByRole('heading', { name: 'Veja como ficou' })).toBeVisible();
  await expect(page.locator('.pagina-docx section.docx')).toBeVisible({ timeout: 20_000 });
}

test('Petrobras: número XX, sem nome pré-cadastrado, Word e PDF, e fica em Ofícios guardados', async ({ page }) => {
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await page.getByRole('button', { name: /Petrobras/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();

  await expect(page.getByRole('heading', { name: 'Quantas reuniões por ano?' })).toBeVisible();
  await page.getByRole('button', { name: /^3/ }).click();
  await page.getByRole('button', { name: /Pular/ }).click();

  // Data confirmada pela voz
  await expect(page.locator('.valor-destaque')).toContainText('Cabo Frio,');
  await dizer(page, 'sim, tá certo');
  await page.getByRole('button', { name: /diga sim ou não/ }).click();
  // Ninguém pré-cadastrado: pergunta quem assina (aqui fica em branco) e o cargo (falado)
  await expect(page.getByRole('heading', { name: 'Quem vai assinar?' })).toBeVisible();
  await page.getByRole('button', { name: /Pular \(fica em branco\)/ }).click();
  await dizer(page, 'presidente, terminei');
  await mic(page).click();
  await expect(page.locator('.valor-destaque')).toHaveText('Presidente');
  await sim(page);
  await expect(page.locator('.pagina-docx section.docx')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Está tudo certo/ }).click();

  await expect(page.getByRole('heading', { name: /Prontinho! Ofício para Petróleo Brasileiro/ })).toBeVisible();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  expect(word.suggestedFilename()).toBe(`Oficio_COOPACAF_Petrobras_${HOJE}.docx`);
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('OFÍCIO Nº XX/2026');
  expect(texto).toContain('três reuniões anuais');
  expect(texto).toContain('Presidente da Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio (COOPACAF)');
  expect(texto).not.toContain('Miguel');
  expect(texto).not.toMatch(/[{}]|undefined/);

  const [pdf] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: /Guardar em PDF/ }).click()]);
  expect(pdf.suggestedFilename()).toBe(`Oficio_COOPACAF_Petrobras_${HOJE}.pdf`);
  const bytes = await ler(pdf);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(bytes.toString('latin1')).toMatch(/\/Count 1\b/); // 1 página

  const fala = await falado(page);
  expect(fala).toContain('Prontinho!');
  expect(fala).toContain('na pasta Downloads'); // "na" não pode virar "número"
  expect(fala).not.toContain('número celular');

  // Ofícios guardados: aparece na lista e dá para baixar de novo
  await page.getByRole('link', { name: 'Ver ofícios guardados' }).click();
  await expect(page.getByRole('heading', { name: 'Ofícios guardados' })).toBeVisible();
  await expect(page.locator('.cartao-guardado')).toHaveCount(1);
  await expect(page.locator('.cartao-guardado')).toContainText('Petrobras – reuniões do GT');
  await page.getByRole('button', { name: 'Abrir e baixar' }).click();
  const [denovo] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  expect(textoDocx(await ler(denovo))).toContain('três reuniões anuais');

  // Na abertura, o botão "Ofícios guardados" continua lá depois de recarregar
  await page.goto('./');
  await expect(page.getByRole('button', { name: /Ofícios guardados/ })).toContainText('1 neste celular');
});

test('Outro pedido falado, sem IA: "terminei", silêncio e "finalizei" encerram a fala', async ({ page }) => {
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await dizer(page, 'outro pedido');
  await page.getByRole('button', { name: /diga qual ofício/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();

  // 1) "terminei" no fim encerra e sai do texto; o app ensina a terminar
  await expect.poll(() => falado(page)).toContain('Quando acabar, diga: terminei');
  await dizer(page, 'secretaria municipal de pesca de cabo frio, terminei');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.valor-destaque')).toHaveText('Secretaria Municipal de Pesca de Cabo Frio');
  await sim(page);

  // 2) silêncio depois de falar encerra sozinho
  await dizer(page, 'não tem');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.getByText('Quando acabar, diga “terminei” ou toque em Terminei')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Conte o que vocês precisam' })).toBeVisible({ timeout: 10_000 });

  // 3) "finalizei" encerra o relato longo sem tocar em nada
  await dizer(page, 'então né a gente quer pedir pra prefeitura arrumar a rampa lá do canal do ita juru que tá toda rachada, finalizei');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.getByText('Peça para alguém da diretoria ler antes de enviar.')).toBeVisible();
  await sim(page);

  await terminarComuns(page, { nome: 'ana dos santos' });
  await expect(page.getByText(/Peça para alguém da diretoria ler este ofício/)).toBeVisible();
  await page.getByRole('button', { name: /Está tudo certo/ }).click();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('Secretaria Municipal de Pesca de Cabo Frio');
  expect(texto).not.toContain('A/C');
  expect(texto).toContain('canal do Itajuru'); // vocabulário corrige "ita juru"
  expect(texto).toContain('Diante do exposto');
  expect(texto.toLowerCase()).not.toMatch(/terminei|finalizei/);
  expect(texto).toContain('Ana dos Santos');
  expect(texto).toContain('Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio (COOPACAF) Cabo Frio,'); // sem cargo
});

test('Contabilidade: botão Terminei e "terminei" ainda parcial encerram a fala', async ({ page }) => {
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await page.getByRole('button', { name: /Contabilidade/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();

  await expect(page.locator('.valor-destaque')).toContainText('PERES & FERNANDES');
  await page.getByRole('button', { name: /Não, quero mudar/ }).click();
  // botão verde "Terminei"
  await dizer(page, 'mar azul contabilidade limitada');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.transcricao')).toContainText('mar azul');
  await page.getByRole('button', { name: /^Terminei$/ }).click();
  await expect(page.locator('.valor-destaque')).toHaveText('MAR AZUL CONTABILIDADE LTDA.');
  await sim(page);
  // "terminei" ainda não confirmado pelo navegador (resultado parcial)
  await dizer(page, '~ana dos santos terminei');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.valor-destaque')).toHaveText('Ana dos Santos');
  await sim(page);
  await page.getByRole('button', { name: /Pular/ }).click();

  await terminarComuns(page);
  await page.getByRole('button', { name: /Está tudo certo/ }).click();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  expect(word.suggestedFilename()).toBe(`Oficio_COOPACAF_Contabilidade_${HOJE}.docx`);
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('MAR AZUL CONTABILIDADE LTDA.');
  expect(texto).toContain('A/C: Ana dos Santos');
  expect(texto).toContain('representante da empresa MAR AZUL CONTABILIDADE LTDA.');
});

test('Navegador que não avisa o fim: o botão Terminei encerra mesmo assim', async ({ page }) => {
  await page.evaluate(() => { (window as unknown as { __semOnend: boolean }).__semOnend = true; });
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await page.getByRole('button', { name: /Contabilidade/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();
  await page.getByRole('button', { name: /Não, quero mudar/ }).click();
  await dizer(page, 'contábil maré alta limitada');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.transcricao')).toContainText('maré alta');
  await page.getByRole('button', { name: /^Terminei$/ }).click();
  await expect(page.locator('.valor-destaque')).toHaveText('CONTÁBIL MARÉ ALTA LTDA.', { timeout: 5_000 });
});

test('Com IA (Worker simulado): Whisper transcreve e o complemento da IA entra no ofício', async ({ page }) => {
  let corpoEnviado: { modo?: string; contexto?: { pedido_do_modelo?: string } } = {};
  let audioRecebido = 0;
  await page.addInitScript(() => localStorage.setItem('oficio-falado:api', '"https://api.teste"'));
  await page.route('https://api.teste/**', async (route) => {
    const req = route.request();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
    const responder = (corpo: unknown) => route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (req.url().endsWith('/transcrever')) {
      audioRecebido = req.postDataBuffer()?.length ?? 0;
      return responder({ texto: 'queria que a contadora explicasse pros cooperado a prestação de conta porque o pessoal não entende e fica desconfiado' });
    }
    corpoEnviado = req.postDataJSON();
    return responder({
      paragrafos: ['Cabe registrar que parte dos cooperados tem dificuldade para compreender a prestação de contas, o que gera desconfiança e reforça a necessidade de esclarecimentos presenciais.'],
      resumo_simples: 'Vocês querem a contadora nas assembleias porque o pessoal não entende a prestação de contas.',
      avisos: [],
    });
  });
  await page.reload();

  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await page.getByRole('button', { name: /Contabilidade/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();
  await sim(page); // destinatário certo
  // Relato longo com Worker: grava o microfone (dispositivo falso do Chrome) e manda ao Whisper
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.relogio')).toBeVisible();
  await page.waitForTimeout(1800);
  await page.getByRole('button', { name: /^Terminei$/ }).click();
  await expect(page.locator('.valor-destaque')).toContainText('Vocês querem a contadora nas assembleias', { timeout: 15_000 });
  expect(audioRecebido).toBeGreaterThan(2000);
  await expect(page.getByText('Peça para alguém da diretoria')).toHaveCount(0);
  expect(corpoEnviado.modo).toBe('complemento');
  expect(corpoEnviado.contexto?.pedido_do_modelo).toMatch(/^Diante do exposto/);
  await sim(page);

  await terminarComuns(page, { cargo: 'tesoureira' });
  await page.getByRole('button', { name: /Está tudo certo/ }).click();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('Tesoureira da Cooperativa');
  expect(texto).toMatch(/desconfiança e reforça a necessidade de esclarecimentos presenciais\.\s+Diante do exposto/);
});
