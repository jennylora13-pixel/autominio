import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type {
  AppData,
  ChatMessage,
  Conversation,
  Premium,
  Profile,
  SavedPrayer,
  Settings,
} from './types'
import { FREE_MESSAGES_PER_DAY, FREE_USES, type PaywallReason, type PremiumFeature } from './lib/premium'
import { isoDate, todayISO } from './lib/format'

const STORAGE_KEY = 'lampada/v1'

const DEFAULT_SETTINGS: Settings = {
  // the store apps don't run next to the server, so they need its full address
  aiEndpoint: import.meta.env.VITE_API_URL ?? '/api/conversa',
  audioMusic: true,
}

const NO_PREMIUM: Premium = { active: false, plan: null, test: false }

const EMPTY: AppData = {
  profile: null,
  premium: NO_PREMIUM,
  usage: { date: '', messages: 0 },
  freeUses: {},
  conversations: [],
  saved: [],
  requests: [],
  prayedDays: [],
  settings: DEFAULT_SETTINGS,
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

function sanitize(p: Partial<AppData>): AppData {
  return {
    profile: p.profile ?? null,
    premium: { ...NO_PREMIUM, ...p.premium },
    usage: p.usage ?? EMPTY.usage,
    freeUses: p.freeUses ?? {},
    conversations: p.conversations ?? [],
    saved: p.saved ?? [],
    requests: p.requests ?? [],
    prayedDays: p.prayedDays ?? [],
    settings: { ...DEFAULT_SETTINGS, ...p.settings },
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? sanitize(JSON.parse(raw) as Partial<AppData>) : EMPTY
  } catch {
    return EMPTY
  }
}

export function titleFrom(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ')
  return t.length > 60 ? t.slice(0, 57) + '…' : t || 'Conversa'
}

/** Consecutive days prayed, ending today (or yesterday, if today is still pending). */
export function streak(days: string[]): number {
  const set = new Set(days)
  const cursor = new Date(todayISO() + 'T12:00:00')
  if (!set.has(todayISO())) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  while (set.has(isoDate(cursor))) {
    count++
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}

interface Store {
  data: AppData
  saveProfile: (p: Profile) => void
  updateProfile: (p: Partial<Profile>) => void
  /** Creates a conversation with a first message and returns its id */
  startConversation: (first: ChatMessage) => string
  addMessage: (conversationId: string, m: ChatMessage) => void
  /** Replaces the text of a message (used while a reply streams in) */
  setMessageText: (conversationId: string, messageId: string, text: string) => void
  deleteConversation: (id: string) => void
  savePrayer: (title: string, paragraphs: string[]) => SavedPrayer
  deleteSaved: (id: string) => void
  addRequest: (text: string) => void
  toggleAnswered: (id: string) => void
  deleteRequest: (id: string) => void
  togglePrayedToday: () => void
  updateSettings: (s: Partial<Settings>) => void
  /** AI messages left today on the free plan (Infinity with Premium) */
  messagesLeft: () => number
  /** Counts one AI message that was answered */
  countMessage: () => void
  /** Same for the other paid features */
  tryPremium: (feature: PremiumFeature) => boolean
  paywall: PaywallReason | null
  openPaywall: (reason: PaywallReason) => void
  closePaywall: () => void
  setPremium: (p: Premium) => void
  replaceAll: (data: AppData) => void
  clearAll: () => void
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(load)
  const [paywall, setPaywall] = useState<PaywallReason | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      /* quota / private mode — ignore */
    }
  }, [data])

  const store = useMemo<Store>(() => {
    const editConversation = (id: string, fn: (c: Conversation) => Conversation) =>
      setData((d) => ({
        ...d,
        conversations: d.conversations.map((c) => (c.id === id ? fn(c) : c)),
      }))

    const todayUsed = () => (data.usage.date === todayISO() ? data.usage.messages : 0)

    return {
      data,
      saveProfile: (profile) => setData((d) => ({ ...d, profile })),
      updateProfile: (p) =>
        setData((d) => (d.profile ? { ...d, profile: { ...d.profile, ...p } } : d)),
      startConversation(first) {
        const id = uid()
        const conv: Conversation = {
          id,
          title: titleFrom(first.text),
          messages: [first],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        setData((d) => ({ ...d, conversations: [conv, ...d.conversations] }))
        return id
      },
      addMessage(cid, m) {
        // the conversation moves to the top of the list
        setData((d) => {
          const c = d.conversations.find((x) => x.id === cid)
          if (!c) return d
          const next = { ...c, messages: [...c.messages, m], updatedAt: Date.now() }
          return { ...d, conversations: [next, ...d.conversations.filter((x) => x.id !== cid)] }
        })
      },
      setMessageText(cid, mid, text) {
        editConversation(cid, (c) => ({
          ...c,
          messages: c.messages.map((m) => (m.id === mid ? { ...m, text } : m)),
        }))
      },
      deleteConversation: (id) =>
        setData((d) => ({ ...d, conversations: d.conversations.filter((c) => c.id !== id) })),
      savePrayer(title, paragraphs) {
        const saved: SavedPrayer = { id: uid(), title: titleFrom(title), paragraphs, createdAt: Date.now() }
        setData((d) => ({ ...d, saved: [saved, ...d.saved] }))
        return saved
      },
      deleteSaved: (id) => setData((d) => ({ ...d, saved: d.saved.filter((s) => s.id !== id) })),
      addRequest: (text) =>
        setData((d) => ({
          ...d,
          requests: [{ id: uid(), text, createdAt: Date.now(), answeredAt: null }, ...d.requests],
        })),
      toggleAnswered: (id) =>
        setData((d) => ({
          ...d,
          requests: d.requests.map((r) =>
            r.id === id ? { ...r, answeredAt: r.answeredAt ? null : Date.now() } : r,
          ),
        })),
      deleteRequest: (id) =>
        setData((d) => ({ ...d, requests: d.requests.filter((r) => r.id !== id) })),
      togglePrayedToday() {
        const today = todayISO()
        setData((d) => ({
          ...d,
          prayedDays: d.prayedDays.includes(today)
            ? d.prayedDays.filter((x) => x !== today)
            : [...d.prayedDays, today],
        }))
      },
      updateSettings: (s) => setData((d) => ({ ...d, settings: { ...d.settings, ...s } })),
      messagesLeft: () =>
        data.premium.active ? Infinity : Math.max(0, FREE_MESSAGES_PER_DAY - todayUsed()),
      countMessage() {
        if (data.premium.active) return
        setData((d) => {
          const used = d.usage.date === todayISO() ? d.usage.messages : 0
          return { ...d, usage: { date: todayISO(), messages: used + 1 } }
        })
      },
      tryPremium(feature) {
        if (data.premium.active) return true
        const used = data.freeUses[feature] ?? 0
        if (used >= FREE_USES) {
          setPaywall(feature)
          return false
        }
        setData((d) => ({ ...d, freeUses: { ...d.freeUses, [feature]: used + 1 } }))
        return true
      },
      paywall,
      openPaywall: setPaywall,
      closePaywall: () => setPaywall(null),
      setPremium: (premium) => setData((d) => ({ ...d, premium })),
      replaceAll: (next) => setData(sanitize(next)),
      clearAll: () =>
        setData((d) => ({
          ...EMPTY,
          profile: d.profile,
          premium: d.premium,
          usage: d.usage,
          freeUses: d.freeUses,
          settings: d.settings,
        })),
    }
  }, [data, paywall])

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider')
  return ctx
}
