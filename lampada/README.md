# Lâmpada 🪔

> “Lâmpada para os meus pés é a tua palavra e luz para o meu caminho.” (Salmo 119:105)

App mobile-first de **conversa sobre a Bíblia e oração**, em português: a pessoa pergunta, desabafa ou pede uma oração e recebe uma resposta acolhedora com versículos.

Funciona no navegador, guarda tudo **no aparelho** e pode ser instalado como app (PWA).

## Funcionalidades

- **Boas-vindas** em 3 perguntas: nome, mulher ou homem (para a concordância certa) e temas que a pessoa quer levar a Deus.
- **Conversar**: chat com IA (Claude) em streaming. As respostas trazem versículos destacados, uma aplicação para o dia e, quando pedido, uma oração em primeira pessoa. Abaixo de cada resposta: **Ouvir** (voz do celular), **Salvar** e **Enviar**, e sugestões como "Ore comigo sobre isso".
- **Minhas conversas**: histórico salvo no aparelho, para continuar depois ou apagar.
- **Hoje**: versículo do dia com declaração, "Conversar sobre ele", sequência de dias em oração e atalhos de conversa a partir dos temas escolhidos.
- **Orações**: 22 temas com oração montada a partir dos versículos (com áudio e fundo suave), **pedidos de oração** que podem ser marcados como respondidos, e **orações salvas**.
- **Sem internet ou sem IA**: o app responde com a biblioteca de versículos que vem dentro dele e avisa que a resposta veio de lá.
- **Premium**: 5 conversas com IA por dia no plano gratuito e o primeiro áudio de presente. A tela de assinatura tem plano anual e mensal, 3 dias grátis e sempre deixa continuar no gratuito. Em Ajustes há um modo de teste que libera o Premium.
- **Cuidado em crise**: se a mensagem indicar risco de suicídio ou autolesão, o app mostra contatos de ajuda (CVV 188, SNS 24), a IA é orientada a acolher e encaminhar, e o limite gratuito nunca bloqueia essa mensagem.
- **Modo claro, escuro ou automático** e **backup** em JSON.

## Rodando

```bash
cd lampada
npm install
npm run dev          # só o app; sem servidor, as respostas vêm da biblioteca offline
```

### Com IA

A chave fica só no servidor, nunca no navegador:

```bash
ant auth login       # ou: export ANTHROPIC_API_KEY=sk-ant-...
npm run server       # servidor de conversa em http://localhost:8787
npm run dev          # em outro terminal; /api é redirecionado para o servidor
```

Para produção, `npm start` gera o app e o servidor entrega o app e a API no mesmo endereço.

O servidor usa o modelo `claude-opus-5-5` com esforço baixo (respostas rápidas e mais baratas), cache do prompt do sistema e reserva automática de modelo se uma resposta for recusada. O comportamento da IA (tom, tamanho, como citar versículos, limites) está no `SYSTEM` de `server/server.mjs`.

### Premium e pagamento

Preços, dias de teste e limite diário ficam em `src/lib/premium.ts` (valores provisórios). Para ativar a cobrança, copie `.env.example` para `.env` e cole os links de checkout.

**Ainda falta para cobrar de verdade:** confirmar o pagamento (webhook do meio de pagamento + conta de usuário) e, no servidor, limitar o uso por pessoa. Hoje o limite de 5 conversas por dia é contado no aparelho.

## Estrutura

```
src/
  pages/           # Today, Chat, Conversations, Prayers, ThemePrayer, Settings, Onboarding
  components/      # Rich (texto com versículos), MessageActions, Paywall, AudioPlayer, TabBar…
  lib/chat.ts      # envia a conversa ao servidor e lê o streaming
  lib/library.ts   # versículo do dia, oração por tema e respostas offline
  lib/markup.ts    # formatação leve das respostas (> versículo, **negrito**, listas)
  data/themes.ts   # biblioteca de temas e versículos (a mesma do Ore a Palavra)
  store.tsx        # estado + localStorage
server/server.mjs  # POST /api/conversa (Claude, streaming SSE) + arquivos do app
```

## Antes de publicar

- **Tradução da Bíblia:** os textos seguem a tradição Almeida. Traduções como ARA, ARC, NVI e NAA têm direitos autorais; para um app comercial, licencie a tradução ou use um texto de domínio público, e confira cada versículo.
- **Nome e marca:** confira se "Lâmpada" está livre nas lojas e no INPI antes de registrar.
- **Apps de loja:** para iPhone e Android, dá para usar o mesmo caminho do Ore a Palavra (Capacitor + Codemagic, veja `../ore-a-palavra/PUBLICAR.md`). Nas lojas, a assinatura precisa ser compra dentro do app (Apple/Google).
