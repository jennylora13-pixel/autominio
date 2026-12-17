export interface ThemeVerse {
  /** Reference, e.g. "Filipenses 4:6-7" */
  ref: string
  text: string
  /** First-person declaration, completes "Por isso eu declaro: …" */
  declaration: string
}

export interface Theme {
  id: string
  name: string
  emoji: string
  /** Accent-free stems; a trailing "=" requires the whole word */
  keywords: string[]
  /** Completes "Pai, eu venho diante de Ti …" */
  opening: string
  closing: string
  verses: ThemeVerse[]
}

/** Woman or man; 'n' only until the person answers in the welcome screens. */
export type Gender = 'f' | 'm' | 'n'

export type ThemeMode = 'light' | 'dark' | 'system'

/** Who wrote a reply: the AI, or the offline verse library when the AI is unavailable. */
export type ReplySource = 'ia' | 'biblioteca'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  createdAt: number
  source?: ReplySource
}

export interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

/** A prayer or reply the person kept. */
export interface SavedPrayer {
  id: string
  title: string
  paragraphs: string[]
  createdAt: number
}

/** Something the person is praying for, marked when answered. */
export interface PrayerRequest {
  id: string
  text: string
  createdAt: number
  answeredAt: number | null
}

export interface Profile {
  name: string
  gender: Gender
  /** Themes chosen in the welcome screens */
  themeIds: string[]
  completedAt: number
}

export interface Settings {
  /** Address of the chat server (see server/server.mjs) */
  aiEndpoint: string
  /** Soft background sound while a prayer is read aloud */
  audioMusic: boolean
}

export interface Premium {
  active: boolean
  plan: string | null
  /** Unlocked from Ajustes for testing, not by a real purchase */
  test: boolean
}

export interface AppData {
  profile: Profile | null
  premium: Premium
  /** AI messages sent today on the free plan */
  usage: { date: string; messages: number }
  /** Free uses of the other paid features */
  freeUses: Record<string, number>
  conversations: Conversation[]
  saved: SavedPrayer[]
  requests: PrayerRequest[]
  /** ISO dates (YYYY-MM-DD) on which the person prayed */
  prayedDays: string[]
  settings: Settings
}
