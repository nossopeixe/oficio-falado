# Ofício Falado

Aplicativo web (PWA) em que um pescador ou pescadora **fala** e recebe o **ofício da cooperativa pronto para assinar**, em **Word (.docx)** e **PDF**. Feito para quem lê pouco: toda tela fala, toda resposta pode ser dada falando ou tocando, e o app confirma os dados em vez de perguntar.

- Hospedagem grátis no **GitHub Pages** (site estático, sem banco de dados, sem login).
- IA opcional num **Cloudflare Worker** gratuito (`worker/`): transcrição com Whisper e redação formal. Sem ela, o app funciona com os modelos prontos e um redator simples.
- Especificação completa: [`PROMPT_MESTRE.md`](PROMPT_MESTRE.md). Passo a passo para publicar: [`LEIA-ME.md`](LEIA-ME.md). Guia para a diretoria: [`GUIA-DE-CAMPO.md`](GUIA-DE-CAMPO.md).

## Como funciona

1. **Toque para começar** → o app se apresenta e pede o microfone.
2. **De qual município?** → os 10 municípios do PEA Pescarte (tocar ou falar). **Qual é a cooperativa?** → as cooperativas daquele município no Painel PGTRs, ou **Outra cooperativa** (a pessoa fala o nome e a sigla; fica guardada no celular). Se a cooperativa só tem sigla, o app pergunta o nome completo (pode pular).
3. **Qual ofício?** → dois **exemplos prontos** (Petrobras – reuniões do GT; Contabilidade – Assembleias) ou **Outro assunto**: a pessoa **fala o assunto** ("pedir gelo para a cooperativa" vira *Assunto: Solicitação de gelo para a cooperativa.*), depois para quem vai ("a Petrobras" vira *Petróleo Brasileiro S.A. – PETROBRAS*) e conta o pedido. Dá para falar o assunto direto no microfone dessa tela.
4. **Perguntas** → quase sempre "Está certo?". Quem assina e o cargo são perguntados (podem ficar em branco). O número do ofício sai como **XX** para preencher à mão. Para terminar de falar: dizer **"terminei"**/**"finalizei"** ou tocar no botão verde **Terminei**.
5. **Revisão** → a página aparece como vai sair; o app lê o resumo ou o ofício inteiro.
6. **Pronto** → Guardar em Word, Guardar em PDF ou Mandar pelo WhatsApp; cartão "Como assinar". O ofício fica em **Ofícios guardados** para baixar de novo.

## Desenvolvimento

```bash
npm ci
npm run dev                 # http://localhost:5173/oficio-falado/
npm test                    # testes de unidade (normalizadores, documentos, Worker)
npm run validar-modelos     # confere modelos .docx × modelos.json
npm run test:e2e            # ponta a ponta no Chrome, com voz simulada
npm run build               # gera dist/
```

Variáveis de build: `VITE_BASE` (caminho no Pages, ex.: `/oficio-falado/`) e `VITE_API_URL` (URL do Worker; vazia = sem IA). O endereço do Worker também pode ser definido por aparelho no modo técnico.

## Estrutura

```
public/modelos/      modelos Word (docxtemplater) + modelos.json (perguntas) + entidades.json (10 municípios e 14 cooperativas)
public/fonts/        Liberation Sans (métrica da Arial) para o PDF — licença OFL
src/documento/       preencher .docx, converter .docx → PDF (pdfmake), baixar e compartilhar
src/fluxo/           motor de perguntas e montagem dos dados do ofício
src/normalizar/      sim/não, números, datas, nomes, órgão, cargo, limpeza da fala, CNPJ
src/voz/             falar (TTS) e ouvir (Web Speech / Whisper)
src/redacao/         cliente do Worker e redator local (sem IA)
src/telas/           Abertura, Escolher, Pergunta, Revisão, Pronto, Como assinar, Privacidade, Técnico
worker/              Cloudflare Worker: /saude, /transcrever, /redigir
e2e/                 testes Playwright com reconhecimento de voz simulado
referencia/          conversor de referência, script de fidelidade, originais
exemplos/            gabarito (.docx e .pdf) que os testes reproduzem
```

## Modelos de ofício

Os `.docx` em `public/modelos/` podem ser editados no Word. Os campos são `{nome_do_campo}`; digite cada campo de uma vez, sem corrigir no meio. Depois rode `npm run validar-modelos`. O PDF é gerado **a partir do .docx preenchido**, então Word e PDF sempre saem iguais. Os modelos usam só parágrafos, negrito/itálico, tamanhos, alinhamento e quebras; tabela ou imagem exigem ampliar `src/documento/docxParaPdf.ts` e o teste de fidelidade.

## Cooperativas e municípios

`public/modelos/entidades.json` traz os 10 municípios do PEA Pescarte e as cooperativas: 12 da página pública de PGTRs do Painel (consultada em 01/12/2026): COOPACAF (Cabo Frio), COOPEMAR, COOPEMAJUP e COOPAMASS (Arraial do Cabo), COOPMAB (Búzios), COOPESCA (Campos e Quissamã), COOPACAMP (Campos), COOPAACAR (Carapebus), COOPAMAC (Macaé), COOPEBBR (Quissamã), COOPEAPRO (Rio das Ostras) e COOPEASFI (São Francisco de Itabapoana). Em São João da Barra, que não tem cooperativa no painel, entraram a **COOPEARTE 5ºDistrito** (Cooperativa de Pescadores Artesanais do 5º Distrito de São João da Barra) e a **COOPESPA-SJB** (Cooperativa de Pescadores e Pescadoras Artesanais de São João da Barra), informadas em 02/12/2026. Total: 14.

- O cabeçalho, o CNPJ, o endereço e a assinatura se ajustam à cooperativa escolhida; linhas sem dado (CNPJ, endereço) somem do ofício.
- Só a COOPACAF e a COOPEASFI têm CNPJ no catálogo; nenhuma além da COOPACAF tem endereço. Complete no modo técnico (vale para aquele celular) ou no próprio `entidades.json` (vale para todos). O campo `_conferir` de cada uma diz o que falta.
- `VITE_ENTIDADES_URL` (opcional, variável do workflow): endereço de um JSON no mesmo formato, para atualizar a lista sem publicar o app de novo.

## Voz

- Padrão: a voz do próprio celular, a 1,2×, preferindo as vozes "naturais"/neurais do aparelho. Siglas longas são lidas como palavra (COOPMAB → "Coopmab"), "Nº" vira "número", etc.
- Opcional: voz natural do servidor (`/falar` no Worker), ligada com `TTS_MODELO` em `worker/wrangler.toml`. O app usa sozinho quando o servidor avisa que está ligada; se falhar, volta para a voz do celular. Tem custo por uso (modelo de terceiros no Workers AI); as falas fixas ficam em cache.

## Modo técnico

Segure o logo "Ofício Falado" por 2 segundos e crie um PIN de 4 números. Ali dá para editar os dados da cooperativa (CNPJ validado), a voz (velocidade padrão 1,2×; voz natural do servidor quando ligada), o endereço da IA, ver o histórico e, na revisão, editar o texto do ofício.

## Privacidade e assinatura

- Nada é guardado em servidor. O ofício e o histórico ficam só no celular (apagáveis em Privacidade). A fala vai ao serviço de voz do navegador ou ao Worker apenas para virar texto; o Worker não registra conteúdo. Aviso conforme a LGPD (Lei 13.709/2018, art. 33 — transferência internacional).
- Assinatura: à caneta (sempre vale) ou pelo gov.br (conta prata/ouro, `assinador.iti.br`; Lei 14.063/2020). Para empresas privadas, confirmar se aceitam (MP 2.200-2/2001, art. 10, § 2º).

## Licenças

Código do app: do proprietário do repositório. Fontes Liberation Sans: SIL Open Font License 1.1 (`public/fonts/LICENSE-OFL.txt`). Atkinson Hyperlegible: SIL OFL 1.1.
