import type { ChatMessage, Profile } from '../types'

/** Error from the chat server; `offline` means the AI can't be reached and the library should answer. */
export class ChatError extends Error {
  constructor(
    message: string,
    readonly offline: boolean,
  ) {
    super(message)
  }
}

const MAX_HISTORY = 20

/**
 * Sends the conversation to the chat server (server/server.mjs) and calls onText
 * with the reply as it grows. Resolves with the full reply.
 */
export async function streamReply(
  endpoint: string,
  history: ChatMessage[],
  profile: Profile | null,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const messages = history
    .filter((m) => m.text.trim())
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.text }))
  // the API expects the conversation to start with the person
  while (messages.length && messages[0].role !== 'user') messages.shift()

  const perfil = profile && {
    nome: profile.name.split(' ')[0],
    tratamento: { f: 'feminino', m: 'masculino', n: 'neutro' }[profile.gender],
  }

  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ messages, perfil }),
      signal,
    })
  } catch (e) {
    if (signal.aborted) throw e
    throw new ChatError('Sem conexão com o servidor.', true)
  }
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => null)) as { erro?: string } | null
    // 503: AI not configured; 404/405: no server behind the app (e.g. opened as a static page)
    const offline = [404, 405, 502, 503, 504].includes(res.status)
    throw new ChatError(body?.erro ?? `O servidor respondeu ${res.status}.`, offline)
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let text = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    let cut: number
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      const event = buffer.slice(0, cut)
      buffer = buffer.slice(cut + 2)
      const line = event.split('\n').find((l) => l.startsWith('data:'))
      if (!line) continue
      const data = JSON.parse(line.slice(5)) as { t?: string; erro?: string; fim?: boolean }
      if (data.erro) throw new ChatError(data.erro, false)
      if (data.t) {
        text += data.t
        onText(text)
      }
    }
  }
  return text
}
