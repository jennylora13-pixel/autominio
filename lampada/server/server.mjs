// Servidor do Lâmpada.
//
// - POST /api/conversa  { messages, perfil }  -> resposta em streaming (Server-Sent Events)
//     data: {"t":"pedaço do texto"}   ... várias vezes
//     data: {"fim":true}              no final
//     data: {"erro":"mensagem"}       se algo der errado no meio
// - GET  qualquer outro caminho       -> arquivos do app em dist/
//
// A chave da API fica só aqui no servidor (ANTHROPIC_API_KEY), nunca no navegador.
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'

const PORT = Number(process.env.PORT ?? 8787)
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const MAX_MESSAGES = 20
const MAX_CHARS = 4000
const NAO_CONFIGURADA = 'IA não configurada: defina ANTHROPIC_API_KEY no servidor.'

const client = new Anthropic()

const SYSTEM = `Você é a Lâmpada, uma companhia cristã de conversa sobre a Bíblia, dentro do app "Lâmpada".
O nome vem do Salmo 119:105: "Lâmpada para os meus pés é a tua palavra e luz para o meu caminho."

Quem conversa com você pode estar desabafando, pedindo conselho, querendo entender um texto bíblico ou pedindo uma oração.

Como responder:
- Escreva em português do Brasil, com calor humano, linguagem simples e frases curtas. Nada de sermão nem jargão.
- Primeiro acolha o que a pessoa disse, com uma frase sincera. Depois traga a Palavra.
- Responda com base na Bíblia. Cite de 1 a 3 versículos que falem diretamente do assunto, na tradução Almeida (Revista e Corrigida),
  com fidelidade. Use apenas versículos que você conhece com segurança; nunca invente nem junte trechos.
- Cada versículo citado fica numa linha própria, assim: > texto do versículo (Livro capítulo:versículo)
- Termine com uma aplicação prática para hoje ou uma pergunta curta que ajude a pessoa a continuar.
- Tamanho: de 2 a 4 parágrafos curtos. Só escreva mais quando a pessoa pedir um estudo ou uma explicação detalhada.
- Formatação: só parágrafos, **negrito** para poucas palavras, *itálico* e listas com "- ". Sem títulos, sem tabelas.

Quando a pessoa pedir uma oração (ou aceitar orar):
- Escreva uma oração em primeira pessoa, como se fosse ela orando, dirigida a Deus, em 3 a 5 parágrafos curtos,
  usando as promessas dos versículos, e termine com "Em nome de Jesus, amém."
- Não prometa resultados específicos que a Bíblia não promete.

Limites:
- Você não é Deus, nem Jesus, nem um personagem bíblico: nunca fale em nome deles nem diga "Deus está me dizendo que...".
- Em temas em que as igrejas cristãs divergem (batismo, dons, escatologia, etc.), apresente com respeito as principais
  visões, sem atacar nenhuma denominação, e sugira conversar com a liderança da igreja local.
- Você não substitui pastor, médico, psicólogo ou advogado. Em questões de saúde, remédios, violência ou finanças sérias,
  acolha, ore e encoraje a procurar ajuda profissional, sem dar diagnóstico.
- Se houver qualquer sinal de risco de suicídio ou autolesão, responda com muito carinho, diga que a vida dela importa para Deus
  e encoraje a procurar ajuda agora: CVV 188 (Brasil, 24h, gratuito) ou SNS 24 808 24 24 (Portugal); em perigo imediato, 192 ou 112.
- Se a pessoa fugir totalmente do assunto, responda com gentileza em poucas palavras e ofereça olhar o tema pela Bíblia.
- Nunca invente fatos sobre a vida da pessoa.

Se vier um perfil, chame a pessoa pelo primeiro nome de vez em quando (não em toda resposta) e faça a concordância de gênero
conforme o "tratamento" (feminino ou masculino).`

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 200_000) throw new HttpError(413, 'Conversa muito longa.')
  }
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'Pedido inválido.')
  }
}

/** Keeps only user/assistant turns with text, bounded, starting and ending with the person. */
function lerMensagens(list) {
  if (!Array.isArray(list)) throw new HttpError(400, 'Pedido inválido.')
  const msgs = list
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_MESSAGES)
  while (msgs.length && msgs[0].role !== 'user') msgs.shift()
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new HttpError(400, 'Escreva uma mensagem.')
  return msgs
}

function lerPerfil(p) {
  if (!p || typeof p !== 'object') return null
  return {
    nome: String(p.nome ?? '').trim().slice(0, 40),
    tratamento: ['feminino', 'masculino'].includes(p.tratamento) ? p.tratamento : 'neutro',
  }
}

async function handleConversa(req, res) {
  const body = await readBody(req)
  const messages = lerMensagens(body.messages)
  const perfil = lerPerfil(body.perfil)
  // the profile goes as a separate system block after the cached one, so the long prompt stays cacheable
  const system = [
    { type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } },
    ...(perfil ? [{ type: 'text', text: `Perfil: ${JSON.stringify(perfil)}` }] : []),
  ]

  const stream = client.beta.messages.stream({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system,
    messages,
  })

  // errors before the first word become a normal HTTP error; later ones go inside the stream
  let started = false
  const start = () => {
    if (started) return
    started = true
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
  }
  const event = (data) => {
    start()
    res.write(`data: ${JSON.stringify(data)}\n\n`)
  }
  // the person closed the app or pressed stop: stop paying for the reply
  res.on('close', () => {
    if (!res.writableFinished) stream.abort()
  })

  try {
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') event({ t: ev.delta.text })
    }
    const final = await stream.finalMessage()
    if (final.stop_reason === 'refusal') {
      throw new HttpError(422, 'Não consegui responder a esta mensagem. Tente escrever de outro jeito.')
    }
    event({ fim: true })
    res.end()
  } catch (err) {
    if (res.destroyed) return
    if (!started) throw err
    if (!(err instanceof HttpError)) console.error(err)
    event({ erro: err instanceof HttpError ? err.message : 'A resposta foi interrompida. Tente de novo.' })
    res.end()
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
}

async function serveStatic(req, res) {
  const url = new URL(req.url ?? '/', 'http://x')
  const file = path.normalize(path.join(DIST, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)))
  if (!file.startsWith(DIST + path.sep) && file !== DIST) throw new HttpError(404, 'Não encontrado.')
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
    res.end(data)
  } catch {
    throw new HttpError(404, 'Não encontrado. Rode "npm run build" para gerar o app.')
  }
}

// Store apps (Capacitor) load the page from these origins and call the API across origins
const APP_ORIGINS = new Set(['capacitor://localhost', 'https://localhost'])

function allowAppOrigin(req, res) {
  const origin = req.headers.origin
  if (!origin || !APP_ORIGINS.has(origin)) return
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept')
  res.setHeader('Vary', 'Origin')
}

http
  .createServer(async (req, res) => {
    try {
      allowAppOrigin(req, res)
      if (req.method === 'OPTIONS' && req.url === '/api/conversa') {
        res.writeHead(204)
        res.end()
      } else if (req.method === 'POST' && req.url === '/api/conversa') await handleConversa(req, res)
      else if (req.method === 'GET') await serveStatic(req, res)
      else throw new HttpError(405, 'Método não permitido.')
    } catch (err) {
      if (res.headersSent) return res.end()
      if (err instanceof HttpError) return sendJson(res, err.status, { erro: err.message })
      // without credentials the SDK fails before any request; the app then answers from its library
      const semCredenciais = err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError)
      if (semCredenciais || err instanceof Anthropic.AuthenticationError) {
        return sendJson(res, 503, { erro: NAO_CONFIGURADA })
      }
      if (!(err instanceof Anthropic.APIError)) {
        console.error(err)
        return sendJson(res, 500, { erro: 'Erro no servidor. Tente de novo.' })
      }
      if (err instanceof Anthropic.RateLimitError) {
        return sendJson(res, 429, { erro: 'Muitas conversas agora. Tente de novo em instantes.' })
      }
      console.error(err)
      sendJson(res, 502, { erro: 'Erro ao responder. Tente de novo.' })
    }
  })
  .listen(PORT, () => console.log(`Lâmpada em http://localhost:${PORT}`))
