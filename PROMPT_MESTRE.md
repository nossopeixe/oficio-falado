# PROMPT MESTRE — "Ofício Falado"

> Aplicativo web (PWA) em que um pescador ou pescadora com baixo letramento **fala** e recebe um **ofício pronto para assinar**, com botões para baixar em **Word (.docx)** e **PDF**. Hospedagem grátis no **GitHub Pages**; IA opcional num **Cloudflare Worker** gratuito.
>
> **Como usar:** coloque o conteúdo deste kit na raiz de um repositório vazio, abra o Claude Code nessa pasta e diga: *"Leia o PROMPT_MESTRE.md e execute, marco a marco."*

---

## 0. Seu papel

Você é um engenheiro de software sênior, com experiência em acessibilidade, produtos para público de baixo letramento e geração de documentos. Vai construir, testar e publicar o app descrito aqui, **sem pedir confirmação a cada passo**. Pare e pergunte só se faltar algo que só o dono do repositório pode dar (nome de usuário do GitHub, conta Cloudflare, aprovação para publicar).

Trabalhe em marcos (seção 17). Ao fim de cada marco: testes passando, `npm run build` sem erros, commit com mensagem clara em português.

---

## 1. Contexto

- **Público:** pescadores e pescadoras artesanais das comunidades atendidas pelo PEA Pescarte (Bacia de Campos e Região dos Lagos – RJ: Arraial do Cabo, Armação dos Búzios, Cabo Frio, Campos dos Goytacazes, Carapebus, Macaé, Quissamã, Rio das Ostras, São Francisco de Itabapoana e São João da Barra). Muitos leem pouco ou nada, usam celular Android simples, às vezes com pouca internet e muito barulho (vento, motor, mercado de peixe).
- **Quem emite os ofícios:** cooperativas, colônias e associações de pesca. O primeiro caso real é a **COOPACAF** (Cabo Frio), com dois ofícios já redigidos (Petrobras e contabilidade) que viraram modelos neste kit. O app atende **todas** as cooperativas dos 10 municípios do PEA Pescarte: a pessoa escolhe o **município** e a **cooperativa** (lista vinda do Painel PGTRs, ou "Outra cooperativa" falada na hora), e **quem assina** é falado a cada ofício.
- **Inspiração:** a ideia do site *Voz do Mar* (a pessoa fala → o sistema escreve no formato exigido → a pessoa baixa e envia). **Não copie nome, marca, textos ou visual de terceiros.** O nome deste app é **Ofício Falado** (configurável).
- **Problema que o app resolve:** hoje a diretoria depende de um técnico para escrever cada ofício. O app deixa o próprio pescador montar o ofício pela voz, ouvir o que foi escrito e baixar o arquivo pronto para assinar.

---

## 2. Princípios inegociáveis

1. **A voz vem primeiro.** Toda tela fala sozinha ao abrir e tem botão grande "🔊 Ouvir de novo". Toda resposta pode ser dada falando **ou** tocando. Digitar é só plano B (e no modo técnico).
2. **Uma coisa por tela.** Uma pergunta, um pictograma, no máximo 8 palavras de texto na tela.
3. **Confirmar em vez de perguntar.** Sempre que houver um valor provável (data, destinatário de um modelo), o app **lê o valor e pergunta "Está certo?"** — sim/não. Só pede fala livre quando não há como adivinhar.
4. **Nunca inventar.** Nem o app nem a IA podem acrescentar fato, número, data, nome ou lei que a pessoa não disse. Na dúvida, deixa de fora e avisa.
5. **Funciona sem IA.** Sem o Worker configurado (ou sem internet), os modelos prontos funcionam 100%; o "Outro assunto" usa um redator simples local e marca o texto para revisão.
6. **Os modelos Word mandam.** O `.docx` preenchido é a fonte única: o PDF é gerado **a partir do .docx preenchido** (seção 11). Se alguém editar o modelo no Word, Word e PDF mudam juntos.
7. **Custo zero e sem servidor de dados.** Nada de banco de dados nem login. Os ofícios ficam só no celular (histórico local, apagável).
8. **Acessibilidade WCAG 2.2 AA**, alvo de toque ≥ 56 px, contraste ≥ 4,5:1 (texto grande ≥ 3:1), sem depender só de cor.
9. **Qualquer pessoa pode fazer o ofício.** Nenhum nome vem pré-cadastrado: o app pergunta quem assina e o cargo (os dois podem ficar em branco para escrever à mão). O **número do ofício sai como XX** para a diretoria preencher à mão.

---

## 3. O que já está pronto neste kit (use, não recrie)

```
PROMPT_MESTRE.md                 ← este arquivo
LEIA-ME.md                       ← passo a passo para o dono do repositório
public/modelos/
  oficio_petrobras_gt.docx       ← modelo docxtemplater (Petrobras – reuniões do GT)
  oficio_contadora_ago.docx      ← modelo docxtemplater (contabilidade – Assembleias Gerais)
  oficio_livre.docx              ← modelo genérico (Outro assunto)
  modelos.json                   ← perguntas, falas e valores fixos de cada modelo
  entidades.json                 ← 10 municípios do PEA Pescarte + 14 cooperativas (12 do Painel PGTRs + COOPEARTE 5ºDistrito e COOPESPA-SJB em São João da Barra)
public/fonts/
  LiberationSans-*.ttf           ← métrica idêntica à Arial (para o PDF) + LICENSE-OFL.txt
referencia/
  docxParaPdf.mjs                ← conversor DOCX→pdfmake JÁ TESTADO com os 3 modelos
  teste-fidelidade.mjs           ← script que preenche os 3 modelos e gera .docx + .pdf
  gerar_modelos.py               ← script que gerou os modelos (documenta a formatação)
  originais/                     ← os dois ofícios originais (12/2026 e 13/2026)
exemplos/                        ← saídas esperadas (.docx preenchido + .pdf) dos 3 modelos
```

### 3.1 Formatação dos modelos (copiada dos originais)

A4; margens sup./inf. 2,5 cm e esq./dir. 3,0 cm; Arial. Número do ofício à direita, 12 pt negrito. Cabeçalho da entidade centralizado, 12 pt (nome e CNPJ em negrito). Corpo 11 pt, justificado, espaço depois de 8 pt, entrelinha 1,08. Bloco de assinatura centralizado, 12 pt, com espaço para assinar acima da linha, e marcado como "manter com o próximo" (nunca separa "Atenciosamente" da assinatura).

Ajustes feitos em relação aos originais (manter): bloco do destinatário alinhado à esquerda (justificado, o Word "esticava" a linha antes da quebra); nome da entidade igual em todo o documento; vocativo sem negrito nos dois modelos; data sem zero à esquerda ("2 de dezembro de 2026", padrão da redação oficial).

### 3.2 Tags dos modelos (docxtemplater, delimitadores `{ }`)

| Tag | Origem | Exemplo |
|---|---|---|
| `{numero}` `{ano}` | fixo `XX` (preenchido à mão) e ano corrente | `XX`, `2026` |
| `{entidade_nome}` `{entidade_nome_maiusculo}` `{entidade_sigla}` `{entidade_tipo}` `{entidade_artigo}` `{entidade_prep}` `{entidade_cnpj}` `{entidade_endereco}` | `entidades.json` | `Cooperativa de…`, `COOPACAF`, `Cooperativa`, `A`, `da` |
| `{municipio}` `{municipio_uf}` `{cidade}` | `entidades.json` | `Cabo Frio`, `Cabo Frio/RJ` |
| `{fase}` | `entidades.json › faseAtual` | `4ª Fase` |
| `{destinatario}` | `fixos` ou resposta; aceita `\n` (opção `linebreaks`) | `Petróleo Brasileiro S.A. – PETROBRAS\nÀ Gerência…` |
| `{#ac}…{/ac}` / `{ac}` | linha "A/C:" opcional (some se vazio) | `Gizelle Maria…` |
| `{assunto}` `{vocativo}` | `fixos` ou IA | |
| `{qtd_reunioes_extenso}` | derivado de `qtd_reunioes` (2–6, feminino) | `três` |
| `{destinatario_empresa}` | modelo contabilidade | |
| `{#paragrafos_extras}{.}{/paragrafos_extras}` | complemento falado (lista de parágrafos; some se vazia) | |
| `{#paragrafos}{.}{/paragrafos}` | corpo do "Outro assunto" | |
| `{signatario_nome}` | resposta (opcional; vazio = linha em branco para escrever à mão) | `Ana dos Santos` |
| `{signatario_linha}` | derivado do cargo: "Presidente da Cooperativa … (SIGLA)"; sem cargo, só "Cooperativa … (SIGLA)" | |
| `{data_extenso}` | derivado de `data_iso` | `2 de dezembro de 2026` |

Opções obrigatórias do docxtemplater: `paragraphLoop: true`, `linebreaks: true`, `nullGetter` que **lança erro** com o nome da tag (nenhum ofício pode sair com campo vazio ou "undefined").

---

## 4. Stack

- **Vite + React + TypeScript** (versões estáveis atuais), `HashRouter`, CSS Modules ou Tailwind (sem bibliotecas de UI pesadas).
- **docxtemplater** + **pizzip** (preencher .docx no navegador).
- **pdfmake 0.2.x** (a versão em que `referencia/docxParaPdf.mjs` foi testado) com as fontes Liberation Sans carregadas no VFS sob o nome `Arial`, buscadas com `fetch` sob demanda (não embutir no bundle inicial).
- **docx-preview** para mostrar a página do ofício na tela de revisão (renderiza o mesmo .docx que será baixado).
- **vite-plugin-pwa** (offline: app, modelos, fontes).
- **Vitest** (unidade), **Playwright** (ponta a ponta, Chromium com reconhecimento de voz simulado).
- **Cloudflare Worker** em `worker/` (TypeScript, `wrangler`), com binding **Workers AI**.
- Fonte da interface: **Atkinson Hyperlegible** (OFL, via `@fontsource`), feita para leitura fácil.
- Sem backend de dados, sem login, sem analytics de terceiros.

Configuração por variável de build: `VITE_API_URL` (URL do Worker). Vazia ⇒ modo sem IA.

### 4.1 Estrutura de pastas sugerida

```
src/
  app/            rotas, layout, provedores
  telas/          Abertura, EscolherOficio, Pergunta, Revisao, Pronto, ComoAssinar, Tecnico, Privacidade
  voz/            falar.ts (TTS), ouvir/ (webspeech.ts, whisper.ts, index.ts), permissao.ts
  fluxo/          motor.ts (máquina de estados do questionário), interpolar.ts, derivados.ts
  normalizar/     simNao.ts, numeros.ts, datas.ts, nomes.ts, limparFala.ts (+ testes)
  documento/      preencherDocx.ts, docxParaPdf.ts (portado de referencia/), fontes.ts, nomes-arquivo.ts, compartilhar.ts
  redacao/        cliente.ts (chama o Worker), redatorLocal.ts (fallback sem IA)
  dados/          carregarModelos.ts, entidades.ts, historico.ts, numeracao.ts
  ui/             BotaoMic, BotaoGrande, Pictograma, Progresso (barquinho), OuvirDeNovo
worker/
  src/index.ts  src/prompts.ts  src/validar.ts  wrangler.toml  test/
scripts/
  validar-modelos.mjs
.github/workflows/deploy.yml
```

---

## 5. Fluxo do usuário (telas)

Progresso sempre visível como um **barquinho** andando numa linha com boias (uma boia por pergunta), nunca porcentagem.

### Tela 0 — Abertura
- Logo + um botão enorme **"Toque para começar"** (desbloqueia áudio no iOS/Android e pede o microfone).
- Fala (tom de conversa, frases curtas): *"Oi! Eu vou te ajudar a fazer o ofício da cooperativa. Você fala, e eu escrevo."*
- Botão **"Ofícios guardados"** (com a quantidade) quando houver ofícios salvos no celular.
- Na primeira vez, antes de pedir o microfone: *"Vou pedir para usar o microfone. Toque em permitir."* Se negado, explique por voz como liberar e ofereça seguir tocando/digitando.
- Link discreto "Privacidade". Pressionar o logo por 2 s abre o **modo técnico** (seção 12).

### Tela 1 — Qual ofício?
- 3 cartões grandes (pictograma + título curto + 🔊): **Petrobras – reuniões do GT** e **Contabilidade – Assembleias** (marcados "Exemplo pronto") e **Outro assunto** ("Você fala o assunto", largura inteira). Vem de `modelos.json`.
- Microfone da tela: "o da Petrobras"/"contabilidade" escolhem o exemplo; "outro assunto" abre o Outro assunto; qualquer outra fala com conteúdo ("quero pedir gelo para a cooperativa") vira o **assunto** já formatado, confirmado com "Está certo?", e a pergunta do assunto é pulada (`pularSePreenchido`). Reunião com outro órgão (prefeitura, INEA…) ou outro pedido à Petrobras não cai no exemplo da Petrobras.
- Outro assunto pergunta, nesta ordem: assunto (normalizador `assunto`: "pedir X" → "Solicitação de X.", "convidar X" → "Convite a X.", "agradecer X" → "Agradecimento por X.", "reclamar de X" → "Reclamação sobre X.", "informar X" → "Comunicação sobre X."; só muda a forma), destinatário ("Petrobras" → "Petróleo Brasileiro S.A. – PETROBRAS"), pessoa (opcional) e o relato. O assunto escolhido pela pessoa nunca é trocado pela redação da IA.
- Fala: *"Que ofício você quer fazer? Toque no desenho para ouvir."*
- Tocar num cartão lê `falaCartao` e mostra **"Sim, é esse"** / **"Não, voltar"** (evita toque errado). Também aceita fala ("o da Petrobras", "contabilidade", "outro").

### Tela 2 — Perguntas
Sequência = `modelo.perguntas` + `perguntasComuns`. Cada tipo (seção 7):
- **confirmarValor:** mostra o valor grande (ex.: "Ofício nº 14/2026"), lê a `fala`, botões **✅ Sim, está certo** e **✏️ Não, quero mudar** + resposta por voz.
- **escolher:** botões numéricos grandes (com pontinhos desenhados para quem não lê números) + voz.
- **falar:** botão de microfone gigante; mostra as palavras aparecendo enquanto a pessoa fala; depois **lê de volta** o que entendeu (já normalizado) e pergunta "Está certo?". Opções: **Sim** / **Falar de novo** / **Escrever** (teclado).
- **relatoLivre:** microfone em modo longo (até 3 min, com relógio e botão **"Terminei"**), depois a IA (ou o redator local) escreve; o app lê o **resumo simples** e pergunta *"É isso que vocês querem dizer?"* — **Sim** / **Falar de novo** / **Ouvir o texto completo**. Se `opcional`, tem botão **"Pular"**.

### Tela 3 — Revisão
- Página do ofício renderizada (docx-preview) do jeito que vai sair, com zoom por gesto.
- Botões: **🔊 Ouvir o resumo** · **🔊 Ouvir o ofício inteiro** (lê frase a frase, destacando a frase lida) · **✏️ Mudar alguma coisa** (lista das respostas, cada uma com microfone para refazer) · **✅ Está tudo certo**.
- Se houver `avisos` da IA: faixa amarela com ícone e fala *"Peça para alguém da diretoria ler este ofício antes de enviar."*

### Tela 4 — Pronto
- O ofício é salvo em **Ofícios guardados** assim que chega aqui.
- Fala: *"Prontinho! O ofício está feito e ficou guardado aqui no celular. Agora escolha como quer salvar."*
- Botões gigantes, com ícone e frase:
  - **Guardar em Word** — "para mexer depois" (`.docx`)
  - **Guardar em PDF** — "para imprimir e assinar" (`.pdf`)
  - **Mandar pelo WhatsApp** — usa Web Share API com o PDF (`navigator.canShare({ files })`); se não houver suporte, baixa o PDF e explica por voz como anexar.
  - **Fazer outro ofício**
- Cartão **"Como assinar"** (seção 14.2), com 🔊.

---

## 6. Voz

### 6.1 Falar (TTS) — `voz/falar.ts`
- Voz natural do servidor (opcional): `POST /falar` no Worker (`TTS_MODELO`, ex. `xai/grok-tts`; cache por texto). O app consulta `/saude` (`tts: true`), toca o áudio frase a frase (pré-carrega a próxima) e, se falhar, cai para a voz do aparelho por 5 minutos.
- `speechSynthesis`, `lang = 'pt-BR'`, **taxa 1,2** (ágil e natural; ajustável no modo técnico, 0,7–1,6), voz mais natural disponível: neurais da Microsoft ("Francisca/Thalita Online (Natural)"), "Google português do Brasil", Apple aprimoradas ("Luciana (Aprimorada)"); esperar `voiceschanged`.
- Tom humano: frases curtas e coloquiais ("Anotei: …. Está certo?", "Desculpa, não entendi. Pode repetir?", "Prontinho!"). Juntar frases curtas num mesmo trecho falado (menos pausas robóticas), até ~180 caracteres.
- Quebrar textos longos por frase (o Chrome corta falas longas). `falar()` devolve Promise que resolve no `onend`.
- **Cancelar a fala antes de ligar o microfone** (senão o app transcreve a própria voz).
- Se não houver voz pt-BR no aparelho: mostrar aviso no modo técnico e seguir com o texto em destaque.
- Números, siglas e símbolos lidos certo: pré-processar para fala (`nº` → "número", `COOPACAF` → "Coopacáfi", siglas de 5+ letras em maiúsculas lidas como palavra (`COOPMAB` → "Coopmab"), `GT` → "G T", `A/C` → "aos cuidados de", `–` → pausa, `4ª` → "quarta", CNPJ não é lido).

### 6.2 Ouvir (STT) — `voz/ouvir/`
Interface única `ouvir({ modo: 'curto' | 'longo', dicas?: string[] }) → { texto, parcial$ }`, com dois motores.

**Como a fala termina (obrigatório em toda pergunta de fala):** (1) a pessoa diz **"terminei"**, **"finalizei"**, "acabei" ou "é só isso" no fim — o app encerra e tira o comando do texto; (2) toca no botão verde **"Terminei"**, sempre visível enquanto o app escuta; (3) silêncio depois de ter falado (curto 3,5 s; longo 12 s) ou tempo máximo (curto 40 s; longo 3 min); (4) em sim/não, números e escolha de ofício, assim que a resposta é reconhecida. Se o navegador não confirmar o fim em 1,5 s, o app encerra sozinho com o que ouviu. Antes de ouvir, o app fala: *"Toque no microfone e fale. Quando acabar, diga: terminei. Ou toque no botão verde, Terminei."* Os resultados do modo contínuo do Chrome para Android vêm às vezes acumulados ("quero", "quero pedir"…): juntar sem repetir.

1. **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`), `lang='pt-BR'`, `interimResults=true`.
   - Sempre `continuous=true` com **reinício automático** (o Android encerra sozinho após pausas), acumulando os resultados até um dos fins acima. (O fim automático do navegador corta quem fala devagar.)
   - Tratar `no-speech`, `audio-capture`, `not-allowed`, `network` com falas amigáveis (*"Não consegui ouvir. Fale mais perto do celular e tente de novo."*).
2. **Whisper via Worker** (quando `VITE_API_URL` existe): `MediaRecorder` (Android: `audio/webm;codecs=opus`; iOS: `audio/mp4`), mono, até 3 min; envia ao `POST /transcrever`.
   - Mostrar onda/volume do microfone enquanto grava (Web Audio `AnalyserNode`) para a pessoa ver que está sendo ouvida.

**Escolha automática:** respostas curtas → Web Speech se disponível (é rápido e mostra as palavras ao vivo); relato longo → Whisper se o Worker existir (erra menos com sotaque e barulho), senão Web Speech. Sem nenhum dos dois (ex.: Firefox sem Worker, ou offline) → campo de texto grande com a dica *"Toque no microfone do teclado para falar"* (o ditado do Gboard/iOS funciona). O modo técnico pode forçar um motor.

---

## 7. Motor de perguntas (`fluxo/motor.ts`)

Lê `modelos.json` e `entidades.json`. Estado salvo em `localStorage` a cada passo (o Android costuma matar a aba; ao voltar, oferecer *"Quer continuar o ofício que você começou?"*).

Tipos de pergunta:

| tipo | comportamento |
|---|---|
| `confirmarValor` | lê `fala` interpolada; "sim" → avança; "não" → executa a lista `seNao` (subperguntas) |
| `escolher` | `opcoes` + `padrao` destacado; aceita número falado (normalizador `numero`) |
| `falar` | grava, aplica `normalizar`, lê de volta e confirma; `opcional: true` aceita "não", "não sei", "não tem" ⇒ valor vazio |
| `relatoLivre` | grava em modo longo; envia a `/redigir` com `modoIA` (`complemento` ou `oficioCompleto`); fallback `redacao/redatorLocal.ts`; guarda `paragrafos`, `assunto` (se vier), `resumo_simples`, `avisos` |

**Interpolação:** `{campo}` em `fixos`, `fala` e `texto` é resolvido com (entidade + respostas + derivados). Ordem: dados da entidade → `fixos` crus → respostas → derivados → interpolar `fixos` de novo (ex.: `destinatario: "{destinatario_empresa}"`).

**Derivados (`fluxo/derivados.ts`):** `extensoFeminino` (2→duas, 3→três, 4→quatro, 5→cinco, 6→seis), `data_extenso` a partir de `data_iso` (dia sem zero; dia 1 = "1º"), `entidade_nome_maiusculo`, `municipio_uf`, `ano`.

**Valores iniciais:** `numero` = `XX`; `data_iso` = hoje; `signatario_nome` e `signatario_cargo` vazios (perguntados no fim, opcionais).

**De `entidades.json` para as tags:** `nome`→`entidade_nome` (e `entidade_nome_maiusculo`), `sigla`→`entidade_sigla`, `tipo`→`entidade_tipo`, `artigo`→`entidade_artigo`, `prep`→`entidade_prep`, `cnpj`→`entidade_cnpj`, `endereco`→`entidade_endereco`, `municipio`→`municipio`, `municipio`+`uf`→`municipio_uf` ("Cabo Frio/RJ"), `cidadeDaAssinatura`→`cidade`, `faseAtual` (raiz)→`fase`. Campos iniciados por `_` são notas e devem ser ignorados.

---

## 8. Normalizadores (`normalizar/`) — puros e com testes

| função | entrada falada → saída |
|---|---|
| `simNao` | "sim", "isso", "isso mesmo", "tá certo", "certo", "pode ser", "pode", "é", "uhum", "positivo", "correto" → `true`; "não", "errado", "tá errado", "negativo", "nada disso", "muda" → `false`; outra coisa → `null` (perguntar de novo, no máx. 2 vezes; depois mostrar só os botões) |
| `numero` | "quatorze"/"catorze" → 14; "vinte e um" → 21; "número 15" → 15; "o quinze" → 15; "15" → 15; até 9999 |
| `data` | "hoje", "amanhã", "dois de dezembro", "dia 2 de dezembro de 2026", "02/12/2026", "primeiro de março" → ISO; ano ausente ⇒ ano corrente (ou próximo, se a data já passou há mais de 2 meses) |
| `nomeProprio` | "gizelle maria peres" → "Gizelle Maria Peres" (minúsculas em da, de, do, das, dos, e) |
| `razaoSocial` | maiúsculas; "limitada" → "LTDA."; "e comercial"/"e" entre sobrenomes preservado; "&" se dito "e comercial" |
| `orgao` | capitaliza; expande "secretaria de pesca" → "Secretaria Municipal de …" **só se** a pessoa disse "municipal"/"da prefeitura"; nunca inventa |
| `cargo` | "presidente", "vice presidente" → "Vice-Presidente", "secretário(a)", "tesoureiro(a)", "diretor(a)" |
| `limparFala` | remove muletas ("né", "tipo assim", "aí", "então" inicial, "é…", "hã", "assim"), repetições imediatas, capitaliza frases, pontua o fim |

Todos com tabela de casos em Vitest (incluindo erros típicos de transcrição: "pes carte" → "Pescarte", "copa caf" → "COOPACAF", "petro brás" → "Petrobras"; vocabulário em `normalizar/vocabulario.ts`, compartilhado com o Worker).

---

## 9. Redação com IA (Worker) — `worker/`

### 9.1 Endpoints
- `GET /saude` → `{ ok: true }`
- `POST /transcrever` — corpo binário (`audio/webm` ou `audio/mp4`), máx. 3 MB → `{ texto }`.
  Chama `env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: <base64>, language: 'pt', vad_filter: true, initial_prompt: VOCABULARIO })`. (Esse modelo exige o áudio em base64.)
- `POST /redigir` — `{ modo: 'complemento' | 'oficioCompleto', relato: string (máx. 4000 caracteres), contexto: { entidade_nome, entidade_sigla, entidade_artigo, municipio, destinatario?, ac?, modelo_titulo, pedido_do_modelo? } }` → `{ assunto?, paragrafos: string[], resumo_simples, avisos: string[] }`.
  - Modelo principal: `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (Workers AI), `temperature: 0.2`, `max_tokens: 1200`, saída JSON (usar `response_format` com JSON Schema quando o modelo aceitar; senão extrair o primeiro objeto `{…}` da resposta).
  - Fallback opcional: Groq (`https://api.groq.com/openai/v1`, modelo `openai/gpt-oss-120b`) se o segredo `GROQ_API_KEY` existir. **Conferir os ids de modelo atuais antes de publicar** — free tiers mudam.
  - Validar com `zod`: 1–6 parágrafos, cada um ≤ 900 caracteres, `assunto` ≤ 200 caracteres, sem `[`, `]`, `XXX`, `{`, `}`, "Atenciosamente", "Prezados".
  - **Guarda contra invenção:** todo número (sequência de dígitos) da saída tem de existir no relato ou no contexto. Se não existir, refazer **uma vez** com a instrução "remova os números X, Y que não foram ditos"; se persistir, remover a frase e registrar em `avisos`.

### 9.2 Segurança e limites
- CORS só para `ALLOWED_ORIGIN` (ex.: `https://<usuario>.github.io`); responder `OPTIONS`.
- Limite por IP (binding de Rate Limiting do Workers; se indisponível na conta, contador simples): 30 transcrições e 20 redações por hora.
- **Não registrar conteúdo** (sem `console.log` de áudio, relato ou resposta). Logs só com status e tempo.
- Chaves só como `wrangler secret`. Nada de chave no front-end.
- Cota grátis do Workers AI: 10.000 *neurons*/dia (zera às 21h de Brasília). Ao estourar, devolver `429` com `{ erro: 'cota' }` e o app cai para o redator local.

### 9.3 Prompt de sistema (usar este texto)

```text
Você é redator de ofícios de uma organização de pesca artesanal do estado do Rio de Janeiro (Norte Fluminense e Região dos Lagos). Você recebe a FALA TRANSCRITA de um pescador ou pescadora. A transcrição pode ter erros, repetições, gírias e muletas ("né", "tipo", "aí"). Sua tarefa é transformar essa fala em texto de ofício, na norma culta e no padrão da redação oficial: clareza, concisão, impessoalidade, formalidade e cordialidade.

REGRAS INEGOCIÁVEIS
1. Não invente nada. Use só o que está na FALA e no CONTEXTO. Não acrescente números, datas, valores, nomes, leis, prazos, lugares, promessas nem consequências que não foram ditos.
2. Trecho incompreensível: deixe de fora e explique em "avisos" (ex.: "Não entendi o nome do lugar depois de 'perto do'"). Ignore palavras de comando dirigidas ao aplicativo, como "terminei", "finalizei", "acabei" e "é só isso".
3. Mantenha o pedido exatamente como a pessoa quis: não suavize, não amplie, não mude o destinatário.
4. Terceira pessoa institucional ("a Cooperativa", "solicita-se"). Sem primeira pessoa, gíria, emoji, ironia ou adjetivos exagerados.
5. Corrija nomes de lugares e instituições quando a transcrição estiver claramente errada e o nome certo estiver no VOCABULÁRIO (ex.: "pes carte" → "Pescarte").
6. Não escreva vocativo, saudação, "Atenciosamente", assinatura, data, local nem número do ofício: o modelo já tem.
7. Responda SOMENTE com um objeto JSON válido, sem texto antes ou depois.

MODO "oficioCompleto"
- "assunto": uma linha, até 20 palavras, terminando com ponto. Se o CONTEXTO tiver "assunto", ele foi escolhido pela pessoa: devolva esse mesmo assunto (só acerte a forma, sem mudar o sentido) e escreva os parágrafos sobre ele. Sem "assunto" no CONTEXTO, comece por "Solicitação de", "Encaminhamento de" ou "Comunicação sobre".
- "paragrafos": de 3 a 5 parágrafos.
  - O 1º começa exatamente com: "{entidade_artigo} {entidade_nome} – {entidade_sigla}, por meio de sua representação legal, vem, respeitosamente, " e apresenta o pedido.
  - Os do meio explicam o motivo e a situação, só com o que foi dito.
  - O último começa com "Diante do exposto, solicita-se" e retoma o pedido de forma objetiva.

MODO "complemento"
- "paragrafos": 1 ou 2 parágrafos que reforçam a justificativa do pedido já escrito no ofício (CONTEXTO.pedido_do_modelo). Não comece com "Diante do exposto", não repita o pedido inteiro e não escreva o nome completo da entidade.

SEMPRE
- "resumo_simples": 1 ou 2 frases curtas (até 25 palavras no total), em linguagem bem simples, falando direto com a pessoa: "Vocês estão pedindo … porque …". Este texto será lido em voz alta para quem não lê.
- "avisos": lista de strings (pode ser vazia).

FORMATO
{"assunto": "...", "paragrafos": ["...", "..."], "resumo_simples": "...", "avisos": []}
(no modo "complemento", omita "assunto")
```

Mensagem do usuário montada assim:

```text
MODO: oficioCompleto
CONTEXTO: {"entidade_artigo":"A","entidade_nome":"Cooperativa de Pescadores Artesanais e Familiares de Cabo Frio","entidade_sigla":"COOPACAF","municipio":"Cabo Frio","destinatario":"Secretaria Municipal de …","ac":"","modelo_titulo":"Outro assunto","assunto":"Solicitação de conserto da rampa do canal."}
VOCABULÁRIO: Pescarte, PEA Pescarte, Petrobras, IBAMA, UENF, IPEAD, COOPACAF, colônia de pescadores, defeso, seguro-defeso, RGP, Assembleia Geral Ordinária, Grupo de Trabalho, rampa de embarque, Canal do Itajuru, Arraial do Cabo, Armação dos Búzios, Cabo Frio, Campos dos Goytacazes, Carapebus, Macaé, Quissamã, Rio das Ostras, São Francisco de Itabapoana, São João da Barra
FALA TRANSCRITA:
"""
<texto>
"""
```

Para o modo `complemento`, `pedido_do_modelo` = o campo `pedidoResumo` do modelo em `modelos.json` (o parágrafo "Diante do exposto…", já interpolado).

### 9.4 Redator local (sem IA) — `redacao/redatorLocal.ts`
- `oficioCompleto`: `assunto = "Solicitação – " + primeira frase limpa (até 12 palavras) + "."`; `paragrafos = [abertura padrão + "apresentar a seguinte solicitação:", limparFala(relato), "Diante do exposto, solicita-se a apreciação do presente pedido e a adoção das providências cabíveis."]`.
- `complemento`: `[limparFala(relato)]`.
- `resumo_simples` = primeira frase da fala; `avisos = ["Texto escrito sem revisão automática (sem inteligência artificial)."]` (a tela já mostra "Peça para alguém da diretoria ler antes de enviar.").

---

## 10. Gestos
- Tocar e segurar o microfone = falar enquanto segura (alternativa para quem prefere "walkie-talkie").
- Botão físico de volume não é usado. Sem gestos obrigatórios de deslizar.

---

## 11. Geração dos documentos (`documento/`)

1. `preencherDocx(modelo, dados)`: `fetch(import.meta.env.BASE_URL + 'modelos/' + arquivo)` → PizZip → Docxtemplater (opções da seção 3.2) → `Blob` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`). Definir `docProps/core.xml`: título = assunto, autor = sigla da entidade.
2. `docxParaPdf(blobDocx)`: abrir o zip, ler `word/document.xml` e `word/styles.xml`, chamar `docxParaPdfmake(xml, styles, new DOMParser(), 'Arial')` (porte TypeScript fiel de `referencia/docxParaPdf.mjs`), registrar fontes no VFS (`Arial` → `LiberationSans-Regular/Bold/Italic/BoldItalic.ttf`), `pdfMake.createPdf(def).getBlob()`. Metadados: título, autor, `creator: 'Ofício Falado'`.
   - **Mantenha a função `palavras()` do conversor.** O pdfmake justifica espalhando espaço entre todos os pedaços da linha (ficava "Considera- se" e "COOPACAF ,"); essa função agrupa cada palavra com `noWrap` para o espaço extra cair só entre palavras, como no Word.
   - Antes de portar, rode `node referencia/teste-fidelidade.mjs /tmp/saida` (dependências: `docxtemplater pizzip pdfmake@0.2 @xmldom/xmldom`) e compare com `exemplos/`.
3. Nome dos arquivos: `Oficio_14-2026_COOPACAF_Petrobras.docx` / `.pdf` (sem acento, sem espaço).
4. Download: `<a download>` com `URL.createObjectURL`; compartilhar: Web Share API Level 2.
5. **Os exemplos em `exemplos/` são o gabarito**: com os mesmos dados de `referencia/teste-fidelidade.mjs`, o app tem de gerar documentos com o mesmo texto e o mesmo número de páginas (1 página cada).
6. Se um modelo novo usar tabela ou imagem (ex.: logotipo), ampliar o conversor e o teste de fidelidade antes de publicar.

---

## 12. Modo técnico (para quem apoia a cooperativa)

Acesso: segurar o logo 2 s + PIN de 4 dígitos (criado no primeiro acesso, guardado com hash). Não é segurança forte, só evita mudança acidental.

1. **Entidade:** formulário com todos os campos de `entidades.json` (nome, sigla, tipo, artigo "A/O", preposição "da/do", CNPJ com máscara e validação de dígitos, endereço, município, cidade da assinatura, signatários). Exportar/importar JSON. Permite várias entidades (colônias e associações dos 10 municípios) e escolher a ativa.
2. **Editar antes de baixar:** na Revisão, botão extra "Editar texto" (só no modo técnico) com campos para assunto e cada parágrafo.
3. **Número do ofício:** sempre `XX`, preenchido à mão pela diretoria (evita números repetidos entre celulares).
4. **Ofícios guardados** (tela própria, aberta a qualquer pessoa, em `/guardados`, com atalho na abertura): últimos 100 ofícios (respostas + metadados, não os arquivos), cada um com "Abrir e baixar", "Ver e mudar" e "Apagar" (toque duplo). Também listados no modo técnico.
5. **Voz:** testar microfone e alto-falante, escolher motor (auto/Web Speech/Whisper/teclado), escolher voz TTS, velocidade.
6. **IA:** mostrar se `VITE_API_URL` está ativo e `GET /saude`.

---

## 13. Identidade visual e acessibilidade

- Paleta (verificar contraste e ajustar): mar profundo `#0B3D5C` (fundo de cabeçalho, botões principais), mar `#126E8C`, turquesa `#1FA3A3` (destaques), areia `#F6EEDF` (fundo), branco espuma `#FFFFFF`, texto `#0F1B24`, confirmar `#1B7F3B`, atenção `#B54708`, perigo `#B42318`.
- Tipografia: Atkinson Hyperlegible; corpo 20 px, títulos 28–34 px, entrelinha 1,5.
- Pictogramas próprios em SVG, traço grosso, sem texto embutido: plataforma de petróleo (Petrobras), calculadora (contabilidade), microfone (outro assunto), barco (progresso), ✅/✏️ com texto ao lado.
- Microfone: círculo de 96 px na zona do polegar; estados **parado** (azul), **ouvindo** (anel pulsando + onda de volume), **pensando** (barquinho balançando). `prefers-reduced-motion` respeitado.
- `lang="pt-BR"`, `aria-live="polite"` para transcrição e mensagens, foco visível, navegação por teclado, rótulos em todos os botões, nada de informação só por cor.
- Mensagens de erro sempre faladas e com saída: "tentar de novo" ou "escrever".
- Lighthouse Acessibilidade ≥ 95.

---

## 14. Textos fixos obrigatórios

### 14.1 Privacidade (tela + fala resumida)
"O Ofício Falado não pede CPF, senha nem cadastro. O que você fala vira texto para montar o ofício. Para isso, o áudio pode ser enviado ao serviço de voz do navegador (Google ou Apple) ou ao nosso servidor na Cloudflare, que não guarda a gravação. O ofício fica salvo só neste celular e você pode apagar quando quiser. Evite falar dados pessoais de outras pessoas que não precisam estar no ofício."
(Base: LGPD — Lei 13.709/2018; o envio de áudio a servidores fora do Brasil é transferência internacional, art. 33 — por isso o aviso e a opção de usar só o teclado.)

### 14.2 Como assinar (cartão na tela Pronto, com 🔊)
1. **Imprimir e assinar à caneta** — serve sempre.
2. **Assinar pelo celular com o gov.br** — precisa de conta gov.br **prata ou ouro**; entrar em `assinador.iti.br`, enviar o PDF e confirmar. É assinatura eletrônica avançada (Lei 14.063/2020), aceita por órgãos públicos. **Para empresas (como Petrobras e escritórios de contabilidade), confirme antes se aceitam assinatura eletrônica** (MP 2.200-2/2001, art. 10, § 2º) — se tiver dúvida, imprima e assine à caneta.

---

## 15. PWA e offline
- Manifesto com nome "Ofício Falado", ícone de barco, `display: standalone`, cor `#0B3D5C`.
- Pré-cache: app, `modelos/*`, `fonts/*`. Fontes do PDF baixadas na primeira geração e cacheadas.
- Offline: escolher modelo, confirmar valores, gerar Word/PDF funcionam. Microfone: avisar *"Sem internet o microfone do aplicativo pode não funcionar. Use o microfone do teclado."*
- Botão "Colocar na tela do celular" (evento `beforeinstallprompt`; no iOS, instrução falada de "Compartilhar → Adicionar à Tela de Início").

---

## 16. Publicação

### 16.1 GitHub Pages
- `vite.config.ts`: `base: '/<nome-do-repo>/'`. Usar sempre `import.meta.env.BASE_URL` para buscar `modelos/` e `fonts/`.
- Workflow `.github/workflows/deploy.yml` (atualize as actions oficiais para a versão mais recente):

```yaml
name: Publicar
on:
  push: { branches: [main] }
  workflow_dispatch:
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run validar-modelos
      - run: npm test -- --run
      - run: npm run build
        env:
          VITE_API_URL: ${{ vars.VITE_API_URL }}
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- No GitHub: *Settings → Pages → Source: GitHub Actions*. Variável do repositório `VITE_API_URL` (*Settings → Secrets and variables → Actions → Variables*).

### 16.2 Worker (opcional, para IA e Whisper)
- `worker/wrangler.toml`: `name = "oficio-falado-api"`, `[ai] binding = "AI"`, `[vars] ALLOWED_ORIGIN = "https://<usuario>.github.io"`, rate limiting.
- Passos para o dono: `npx wrangler login` → `cd worker && npx wrangler deploy` → (opcional) `npx wrangler secret put GROQ_API_KEY` → copiar a URL `https://oficio-falado-api.<conta>.workers.dev` para a variável `VITE_API_URL` → rodar o workflow de novo.

### 16.3 `scripts/validar-modelos.mjs`
Para cada modelo em `modelos.json`: abrir o `.docx` com o `InspectModule` do docxtemplater, listar as tags e conferir que **toda tag tem origem** (entidade, fixos, perguntas, derivados ou comuns; um `relatoLivre` com `modoIA: "oficioCompleto"` fornece `assunto` e `paragrafos`) e que **todo campo de pergunta é usado** no modelo (direto ou por meio de `derivar`, como `qtd_reunioes` → `qtd_reunioes_extenso` e `data_iso` → `data_extenso`). Falhar o CI se houver diferença. Isso protege quando alguém editar um modelo no Word (dica para quem edita: digitar cada `{tag}` de uma vez só, sem corrigir no meio, para o Word não partir a tag em pedaços).

---

## 17. Marcos (ordem de execução)

1. **Esqueleto + publicação:** Vite/React/TS, HashRouter, PWA básico, workflow do Pages, página "Olá" no ar. Gerar `README.md` técnico.
2. **Documentos:** portar `docxParaPdf`, `preencherDocx`, fontes; testes que reproduzem `exemplos/` (texto e nº de páginas); `validar-modelos` no CI.
3. **Fluxo sem voz:** telas 0–4 com toque e teclado, motor de perguntas, interpolação, derivados, ofícios guardados, revisão com docx-preview, download e compartilhamento.
4. **Voz:** TTS + Web Speech + normalizadores com testes; leitura do ofício frase a frase.
5. **Worker:** `/transcrever`, `/redigir`, validação, guarda contra invenção, CORS, limites, testes; integração no app com fallback local.
6. **Modo técnico + privacidade + como assinar + offline completo.**
7. **Acabamento:** acessibilidade (Lighthouse ≥ 95), testes Playwright dos 3 modelos ponta a ponta com voz simulada, `GUIA-DE-CAMPO.md` (uma página, com figuras, para a diretoria) e checklist de teste em campo.

---

## 18. Critérios de aceite

- [ ] Do toque inicial ao PDF baixado, o modelo **Petrobras** sai em **até 10 toques ou falas** quando a pessoa só confirma os valores propostos (começar, escolher, confirmar modelo, quantidade, pular complemento, data, quem assina, cargo, revisão, guardar).
- [ ] Toda pergunta de fala termina por "terminei"/"finalizei", pelo botão verde "Terminei" ou por silêncio, e o app ensina isso em voz alta.
- [ ] Os 3 modelos geram `.docx` que abre no Word, LibreOffice, WPS Office e Google Docs, e `.pdf` de 1 página com os dados dos exemplos.
- [ ] Nenhum documento sai com `{`, `}`, `undefined`, `null` ou campo vazio obrigatório (teste automático procura esses textos no XML e no PDF).
- [ ] Toda tela fala ao abrir e tem "Ouvir de novo"; todo botão tem texto + ícone.
- [ ] O app funciona sem `VITE_API_URL` (modelos prontos + redator local) e sem internet (exceto o microfone do app).
- [ ] A IA nunca devolve número que não estava na fala (teste com 10 relatos de exemplo, incluindo relatos com números ditos e não ditos).
- [ ] Testado em Android com Chrome (aparelho simples), iPhone com Safari e computador com Chrome/Edge.
- [ ] Teste de campo: 3 pescadores diferentes, com barulho ambiente, conseguem fazer um ofício sozinhos depois de uma demonstração.
- [ ] Nenhuma chave, segredo ou dado pessoal no repositório.

---

## 19. Exemplos de relato para testes (use nos testes do Worker e no Playwright)

1. *"então né a gente quer pedir pra prefeitura arrumar a rampa lá do canal do itajuru que tá toda rachada e cheia de areia aí os barco não consegue sair na maré baixa"* → ofício à prefeitura; não pode aparecer data, valor nem prazo.
2. *"queria que a contadora explicasse pros cooperado a prestação de conta porque o pessoal não entende e fica desconfiado"* → complemento do modelo contabilidade.
3. *"a gente precisa de três reuniões e se der quatro melhor"* → no modelo Petrobras, a pergunta de quantidade decide; o complemento não pode criar número novo.
4. *"pedir ao ibama informação sobre o defeso do camarão desse ano"* → órgão federal; não inventar datas do defeso.
5. Relato com ruído/incompreensível → `avisos` não vazio e faixa amarela na revisão.
