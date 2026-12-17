import { THEMES } from '../data/themes'
import { findThemes, normalize } from './search'

/** "/api/conversa" or "https://x/api/conversa" -> the same base with another route. */
export function apiUrl(chatEndpoint: string, route: string): string {
  return chatEndpoint.replace(/\/conversa\/?$/, '') + route
}

export interface Passage {
  referencia: string
  texto: string
  porque: string
}

export interface SearchResult {
  resumo: string
  biblia_fala_diretamente: boolean
  tema: string
  passagens: Passage[]
  /** 'biblioteca' when the AI wasn't reachable and the offline library answered */
  fonte: 'ia' | 'biblioteca'
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly offline: boolean,
  ) {
    super(message)
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch {
    throw new ApiError('Sem conexão com o servidor.', true)
  }
  const body = (await res.json().catch(() => null)) as (T & { erro?: string }) | null
  if (!res.ok || !body) {
    throw new ApiError(body?.erro ?? `O servidor respondeu ${res.status}.`, [404, 405, 502, 503, 504].includes(res.status))
  }
  return body
}

export async function searchBible(chatEndpoint: string, q: string): Promise<SearchResult> {
  const r = await call<Omit<SearchResult, 'fonte'>>(apiUrl(chatEndpoint, '/buscar'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q }),
  })
  return { ...r, fonte: 'ia' }
}

/** Offline search over the verses that ship with the app: themes first, then words in the text. */
export function searchLibrary(q: string): SearchResult {
  const themes = findThemes(q, 2)
  const words = normalize(q).split(' ').filter((w) => w.length > 3)
  const seen = new Set<string>()
  const passagens: Passage[] = []
  const add = (ref: string, text: string, why: string) => {
    if (seen.has(ref) || passagens.length >= 8) return
    seen.add(ref)
    passagens.push({ referencia: ref, texto: text, porque: why })
  }
  for (const t of themes) for (const v of t.verses) add(v.ref, v.text, `Sobre ${t.name.toLowerCase()}.`)
  if (words.length) {
    for (const t of THEMES)
      for (const v of t.verses) {
        const hay = normalize(v.text)
        if (words.some((w) => hay.includes(w))) add(v.ref, v.text, 'Contém as palavras da sua busca.')
      }
  }
  return {
    resumo: passagens.length
      ? 'Resultados da biblioteca de versículos que vem no app. Conecte o servidor para buscar em toda a Bíblia.'
      : 'Não encontrei nada na biblioteca do app. Conecte o servidor para buscar em toda a Bíblia, ou tente palavras como ansiedade, medo, perdão, família.',
    biblia_fala_diretamente: passagens.length > 0,
    tema: themes[0]?.name ?? q,
    passagens,
    fonte: 'biblioteca',
  }
}

export type VideoKind = 'estudo' | 'pregacao'

export interface Video {
  id: string
  titulo: string
  canal: string
  thumb: string
  publicado: string
}

export async function fetchVideos(chatEndpoint: string, tema: string, tipo: VideoKind): Promise<Video[]> {
  const url = apiUrl(chatEndpoint, `/videos?q=${encodeURIComponent(tema)}&tipo=${tipo}`)
  return (await call<{ videos: Video[] }>(url)).videos
}

/** The same search on YouTube itself, for when the server can't list videos. */
export function youtubeSearchUrl(tema: string, tipo: VideoKind): string {
  const q = `${tipo === 'estudo' ? 'estudo bíblico' : 'pregação'} ${tema}`
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
}
