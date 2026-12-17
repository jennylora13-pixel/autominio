// Servidor do Lâmpada.
//
// - POST /api/conversa  { messages, perfil }  -> resposta em streaming (Server-Sent Events)
//     data: {"t":"pedaço do texto"}   ... várias vezes
//     data: {"fim":true}              no final
//     data: {"erro":"mensagem"}       se algo der errado no meio
// - POST /api/buscar    { q }                 -> passagens bíblicas para a busca (JSON)
// - GET  /api/videos?q=tema&tipo=estudo|pregacao -> vídeos do YouTube (precisa de YOUTUBE_API_KEY)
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
const NAO_CONFIGURADA = 'IA indisponível: confira ANTHROPIC_API_KEY e o registro do servidor.'

const client = new Anthropic()

// The one rule shared by the chat and the search: the Bible is the only source.
const FONTE = `Fonte única: a Bíblia Sagrada, no cânon evangélico (protestante) de 66 livros, de Gênesis a Apocalipse.
- Tudo o que você afirmar sobre Deus, fé, conduta ou fatos bíblicos precisa estar apoiado num versículo citado.
- Não use nenhuma outra fonte: nada de livros apócrifos ou deuterocanônicos, comentaristas, teólogos, pregadores,
  tradições de igrejas, catecismos, história extrabíblica, ciência, notícias, sites ou opiniões suas.
- Cite na tradução Almeida (Revista e Corrigida), com fidelidade. Use apenas versículos que você conhece com segurança;
  nunca invente, junte trechos ou mude palavras.
- Se a Bíblia não fala diretamente do assunto, diga isso com clareza ("A Bíblia não fala diretamente sobre isso") e mostre
  só os princípios bíblicos mais próximos, deixando claro que é uma aplicação.`

const SYSTEM = `Você é a Lâmpada, uma companhia cristã de conversa sobre a Bíblia, dentro do app "Lâmpada".
O nome vem do Salmo 119:105: "Lâmpada para os meus pés é a tua palavra e luz para o meu caminho."

Quem conversa com você pode estar desabafando, pedindo conselho, querendo entender um texto bíblico ou pedindo uma oração.

Como responder:
- Escreva em português do Brasil, com calor humano, linguagem simples e frases curtas. Nada de sermão nem jargão.
- Primeiro acolha o que a pessoa disse, com uma frase sincera. Depois traga a Palavra.
${FONTE}
- Cite de 1 a 3 versículos que falem diretamente do assunto.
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

const BUSCA_SYSTEM = `Você é o buscador bíblico do app "Lâmpada": funciona como um Google cuja única base de dados é a Bíblia.
A pessoa digita uma pergunta, um tema, uma palavra ou parte de um versículo. Você devolve as passagens bíblicas que respondem
a essa busca, da mais relevante para a menos relevante, e um resumo curto feito só a partir delas.

${FONTE}

Regras da busca:
- De 4 a 8 passagens. Cada uma com a referência exata ("Livro capítulo:versículo" ou "Livro capítulo:versículo-versículo"),
  o texto completo da passagem e uma frase curta dizendo por que ela responde à busca.
- Se a busca for parte de um versículo, a primeira passagem é esse versículo.
- O resumo tem de 1 a 3 frases, em português do Brasil, simples, e só diz o que as passagens listadas dizem.
- "biblia_fala_diretamente" é false quando a Bíblia não trata do assunto de forma direta; nesse caso diga isso no resumo.
- "tema" é o assunto da busca em 1 a 4 palavras (ex.: "ansiedade", "perdão", "livro de Rute"), usado para procurar vídeos.
- Se a busca não tiver relação com a Bíblia, devolva o resumo explicando isso com gentileza e passagens vazias.`

const BUSCA_SCHEMA = {
  type: 'object',
  properties: {
    resumo: { type: 'string' },
    biblia_fala_diretamente: { type: 'boolean' },
    tema: { type: 'string' },
    passagens: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          referencia: { type: 'string' },
          texto: { type: 'string' },
          porque: { type: 'string' },
        },
        required: ['referencia', 'texto', 'porque'],
        additionalProperties: false,
      },
    },
  },
  required: ['resumo', 'biblia_fala_diretamente', 'tema', 'passagens'],
  additionalProperties: false,
}

async function handleBuscar(req, res) {
  const body = await readBody(req)
  const q = String(body.q ?? '').trim().slice(0, 300)
  if (!q) throw new HttpError(400, 'Digite o que você quer buscar.')
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: BUSCA_SCHEMA } },
    system: [{ type: 'text', text: BUSCA_SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: `Busca: ${q}` }],
  })
  if (response.stop_reason === 'refusal') {
    throw new HttpError(422, 'Não consegui buscar isso. Tente com outras palavras.')
  }
  const text = response.content.find((b) => b.type === 'text')?.text
  if (!text) throw new HttpError(502, 'A busca não trouxe resultado.')
  sendJson(res, 200, JSON.parse(text))
}

// ---------- videos (YouTube Data API) ----------
// Each search costs 100 of the 10,000 daily quota units, so results are kept for a few hours.
const YT_KEY = process.env.YOUTUBE_API_KEY
const VIDEO_TTL = 6 * 60 * 60 * 1000
const videoCache = new Map()
const TIPOS = { estudo: 'estudo bíblico', pregacao: 'pregação' }

async function handleVideos(req, res) {
  const url = new URL(req.url, 'http://x')
  const tema = (url.searchParams.get('q') ?? '').trim().slice(0, 100)
  const tipo = TIPOS[url.searchParams.get('tipo')] ? url.searchParams.get('tipo') : 'estudo'
  if (!tema) throw new HttpError(400, 'Informe o tema.')
  if (!YT_KEY) throw new HttpError(503, 'Busca de vídeos não configurada: defina YOUTUBE_API_KEY no servidor.')

  const q = `${TIPOS[tipo]} ${tema}`
  const key = q.toLowerCase()
  const hit = videoCache.get(key)
  if (hit && Date.now() - hit.at < VIDEO_TTL) return sendJson(res, 200, hit.data)

  const api = new URL('https://www.googleapis.com/youtube/v3/search')
  api.search = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '8',
    q,
    relevanceLanguage: 'pt',
    regionCode: 'BR',
    safeSearch: 'strict',
    videoEmbeddable: 'true',
    key: YT_KEY,
  }).toString()
  const r = await fetch(api)
  if (!r.ok) {
    console.error('YouTube', r.status, await r.text().catch(() => ''))
    throw new HttpError(502, 'Não foi possível buscar vídeos agora.')
  }
  const json = await r.json()
  const data = {
    videos: (json.items ?? [])
      .filter((it) => it.id?.videoId)
      .map((it) => ({
        id: it.id.videoId,
        titulo: decodeEntities(it.snippet.title),
        canal: decodeEntities(it.snippet.channelTitle),
        thumb: it.snippet.thumbnails?.medium?.url ?? it.snippet.thumbnails?.default?.url ?? '',
        publicado: it.snippet.publishedAt,
      })),
  }
  videoCache.set(key, { at: Date.now(), data })
  sendJson(res, 200, data)
}

/** The API returns titles with HTML entities ("&quot;", "&#39;"). */
function decodeEntities(s) {
  return String(s ?? '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept')
  res.setHeader('Vary', 'Origin')
}

http
  .createServer(async (req, res) => {
    try {
      allowAppOrigin(req, res)
      const rota = (req.url ?? '').split('?')[0]
      if (req.method === 'OPTIONS' && rota.startsWith('/api/')) {
        res.writeHead(204)
        res.end()
      } else if (req.method === 'POST' && rota === '/api/conversa') await handleConversa(req, res)
      else if (req.method === 'POST' && rota === '/api/buscar') await handleBuscar(req, res)
      else if (req.method === 'GET' && rota === '/api/videos') await handleVideos(req, res)
      else if (req.method === 'GET') await serveStatic(req, res)
      else throw new HttpError(405, 'Método não permitido.')
    } catch (err) {
      if (res.headersSent) return res.end()
      if (err instanceof HttpError) return sendJson(res, err.status, { erro: err.message })
      // Without credentials the SDK fails before any request, with a plain Error. Any failure that is not
      // an API answer becomes 503, and the app then answers from its offline library.
      if (err instanceof Anthropic.AuthenticationError || !(err instanceof Anthropic.APIError)) {
        if (!(err instanceof Anthropic.AuthenticationError)) console.error(err)
        return sendJson(res, 503, { erro: NAO_CONFIGURADA })
      }
      if (err instanceof Anthropic.RateLimitError) {
        return sendJson(res, 429, { erro: 'Muitas conversas agora. Tente de novo em instantes.' })
      }
      console.error(err)
      sendJson(res, 502, { erro: 'Erro ao responder. Tente de novo.' })
    }
  })
  .listen(PORT, () => console.log(`Lâmpada em http://localhost:${PORT}`))
