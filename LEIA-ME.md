# Ofício Falado — como publicar

O app já está construído e testado. Para colocá-lo no ar:

## 1. Repositório
1. No GitHub, crie um repositório **público** chamado `oficio-falado` (pode ser na conta da cooperativa/projeto).
2. Envie este código para ele (branch `main`).

## 2. Site no ar (GitHub Pages)
1. No repositório: **Settings → Pages → Source: GitHub Actions**.
2. A cada envio para a `main`, o workflow **Publicar** testa tudo e publica em
   `https://nossopeixe.github.io/oficio-falado/`.
   - O caminho é calculado pelo nome do repositório. Para outro caminho, crie a variável `VITE_BASE` (ex.: `/oficios/`).

## 3. (Opcional) IA e reconhecimento de voz melhorado
Sem isso o app funciona: os ofícios prontos saem completos e o "Outro assunto" sai com texto simples, marcado para revisão.
Com isso, o "Outro assunto" é escrito em linguagem formal e a fala longa é transcrita pelo Whisper (erra menos com sotaque e barulho).

1. Crie uma conta grátis na Cloudflare.
2. `worker/wrangler.toml` já libera `https://nossopeixe.github.io` em `ALLOWED_ORIGIN` (se mudar de conta, troque ali).
3. No terminal, na pasta do projeto: `npx wrangler login` e depois `npm run worker:deploy`.
4. Copie a URL exibida (`https://oficio-falado-api.SUA_CONTA.workers.dev`).
5. No GitHub: **Settings → Secrets and variables → Actions → Variables → New variable**: `VITE_API_URL` = a URL. Rode o workflow **Publicar** de novo.
   - Alternativa sem publicar de novo: no app, modo técnico → "Endereço da API neste celular".
6. (Opcional) Reserva no Groq: `cd worker && npx wrangler secret put GROQ_API_KEY`.

Cota grátis do Workers AI: 10.000 *neurons*/dia (renova às 21h de Brasília). Se acabar, o app usa o redator simples sozinho.

7. (Opcional, **pago por uso**) Voz mais natural: em `worker/wrangler.toml`, tire o `#` de `TTS_MODELO` (ex.: `xai/grok-tts`) e `TTS_VOZ`, e rode `npm run worker:deploy` de novo. O app passa a usar essa voz sozinho; sem isso, usa a voz do celular a 1,2×.

## 4. Conferir antes de usar com os pescadores
- **Cooperativas:** o app já traz 14 cooperativas por município: as 12 do Painel PGTRs e, em São João da Barra, a COOPEARTE 5ºDistrito e a COOPESPA-SJB. Falta completar **CNPJ e endereço** da maioria e o **nome completo da COOPMAB e da COOPEAPRO** (o painel só tem a sigla). Sem isso o ofício sai sem essas linhas. Complete em `public/modelos/entidades.json` (campo `_conferir` diz o que falta em cada uma).
- **COOPACAMP:** no painel, o nome está "Pescadores e Pescadores"; o app usa "Pescadores e Pescadoras" (como no histórico do PGTR). Confirme no cartão CNPJ.
- **Razão social da COOPACAF:** os ofícios originais alternam "Cooperativa **de** Pescadores" e "Cooperativa **dos** Pescadores". O app usa "de". Confira no cartão CNPJ e ajuste no modo técnico (ou em `public/modelos/entidades.json`).
- **Número do ofício:** sai como **XX** para preencher à mão. **Quem assina** é perguntado a cada ofício (pode ficar em branco).
- **Exemplos:** `exemplos/` usa dados fictícios no "Outro assunto" e no parágrafo extra da contabilidade (só gabarito de teste).
- **Assinatura e LGPD:** ver `GUIA-DE-CAMPO.md` e a tela Privacidade do app.

Mais detalhes técnicos: `README.md`. Especificação: `PROMPT_MESTRE.md`.
