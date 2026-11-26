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

async function terminarComuns(page: Page, numero: string) {
  await expect(page.locator('.valor-destaque')).toContainText(`Ofício nº ${numero}/2026`);
  await sim(page); // número
  await expect(page.locator('.valor-destaque')).toContainText('Cabo Frio,');
  await sim(page); // data
  await expect(page.locator('.valor-destaque')).toContainText('Miguel Roberto da Silva');
  await sim(page); // assinatura
  await expect(page.getByRole('heading', { name: 'Veja como ficou' })).toBeVisible();
  await expect(page.locator('.pagina-docx section.docx')).toBeVisible({ timeout: 20_000 });
}

test('Petrobras: só confirmando, sai Word e PDF com o número certo', async ({ page }) => {
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await page.getByRole('button', { name: /Petrobras/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();

  await expect(page.getByRole('heading', { name: 'Quantas reuniões por ano?' })).toBeVisible();
  await page.getByRole('button', { name: /^3/ }).click();
  await page.getByRole('button', { name: /Pular/ }).click();

  // Confirma o número do ofício pela voz
  await dizer(page, 'sim, tá certo');
  await page.getByRole('button', { name: /diga sim ou não/ }).click();
  await expect(page.locator('.valor-destaque')).toContainText('Cabo Frio,');
  await sim(page);
  await sim(page);
  await expect(page.locator('.pagina-docx section.docx')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Está tudo certo/ }).click();

  await expect(page.getByRole('heading', { name: /Pronto! Ofício nº 14\/2026/ })).toBeVisible();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  expect(word.suggestedFilename()).toBe('Oficio_14-2026_COOPACAF_Petrobras.docx');
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('OFÍCIO Nº 14/2026');
  expect(texto).toContain('três reuniões anuais');
  expect(texto).not.toMatch(/[{}]|undefined/);

  const [pdf] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: /Guardar em PDF/ }).click()]);
  expect(pdf.suggestedFilename()).toBe('Oficio_14-2026_COOPACAF_Petrobras.pdf');
  const bytes = await ler(pdf);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(bytes.toString('latin1')).toMatch(/\/Count 1\b/); // 1 página

  const fala = await falado(page);
  expect(fala).toContain('O ofício número 14 está feito');
  expect(fala).toContain('guardado no celular'); // "no" não pode virar "número"
  expect(fala).not.toContain('número celular');

  // O próximo ofício já sai com o número 15
  await page.getByRole('button', { name: /Fazer outro ofício/ }).click();
  await page.getByRole('button', { name: /Petrobras/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();
  await page.getByRole('button', { name: /^3/ }).click();
  await page.getByRole('button', { name: /Pular/ }).click();
  await expect(page.locator('.valor-destaque')).toContainText('Ofício nº 15/2026');
});

test('Outro pedido falado, sem IA: redator local escreve e pede revisão', async ({ page }) => {
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await dizer(page, 'outro pedido');
  await page.getByRole('button', { name: /diga qual ofício/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();

  await dizer(page, 'secretaria municipal de pesca de cabo frio');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.valor-destaque')).toHaveText('Secretaria Municipal de Pesca de Cabo Frio');
  await sim(page);

  await dizer(page, 'não tem');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();

  await expect(page.getByRole('heading', { name: 'Conte o que vocês precisam' })).toBeVisible();
  await dizer(page, 'então né a gente quer pedir pra prefeitura arrumar a rampa lá do canal do ita juru que tá toda rachada');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.transcricao')).toContainText('rampa');
  await page.getByRole('button', { name: /^Terminei$/ }).click();
  await expect(page.getByText('Peça para alguém da diretoria ler antes de enviar.')).toBeVisible();
  await sim(page);

  await terminarComuns(page, '14');
  await expect(page.getByText(/Peça para alguém da diretoria ler este ofício/)).toBeVisible();
  await page.getByRole('button', { name: /Está tudo certo/ }).click();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('Secretaria Municipal de Pesca de Cabo Frio');
  expect(texto).not.toContain('A/C');
  expect(texto).toContain('canal do Itajuru'); // vocabulário corrige "ita juru"
  expect(texto).toContain('Diante do exposto');
});

test('Contabilidade: troca a empresa e a pessoa pela voz', async ({ page }) => {
  await page.getByRole('button', { name: /Toque para começar/ }).click();
  await page.getByRole('button', { name: /Contabilidade/ }).click();
  await page.getByRole('button', { name: /Sim, é esse/ }).click();

  await expect(page.locator('.valor-destaque')).toContainText('PERES & FERNANDES');
  await page.getByRole('button', { name: /Não, quero mudar/ }).click();
  await dizer(page, 'mar azul contabilidade limitada');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await expect(page.locator('.valor-destaque')).toHaveText('MAR AZUL CONTABILIDADE LTDA.');
  await sim(page);
  await dizer(page, 'ana dos santos');
  await page.getByRole('button', { name: /Tocar para falar|Toque para falar/ }).click();
  await sim(page);
  await page.getByRole('button', { name: /Pular/ }).click();

  await terminarComuns(page, '14');
  await page.getByRole('button', { name: /Está tudo certo/ }).click();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  expect(word.suggestedFilename()).toBe('Oficio_14-2026_COOPACAF_Contabilidade.docx');
  const texto = textoDocx(await ler(word));
  expect(texto).toContain('MAR AZUL CONTABILIDADE LTDA.');
  expect(texto).toContain('A/C: Ana dos Santos');
  expect(texto).toContain('representante da empresa MAR AZUL CONTABILIDADE LTDA.');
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

  await terminarComuns(page, '14');
  await page.getByRole('button', { name: /Está tudo certo/ }).click();
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Guardar em Word/ }).click()]);
  const texto = textoDocx(await ler(word));
  expect(texto).toMatch(/desconfiança e reforça a necessidade de esclarecimentos presenciais\.\s+Diante do exposto/);
});
