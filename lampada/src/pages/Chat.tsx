import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import TopBar from '../components/TopBar'
import Rich from '../components/Rich'
import MessageActions from '../components/MessageActions'
import CareNotice from '../components/CareNotice'
import { IconLamp, IconList, IconPlus, IconSend, IconStop } from '../components/icons'
import { uid, useStore } from '../store'
import { ChatError, streamReply } from '../lib/chat'
import { libraryReply } from '../lib/library'
import { looksLikeCrisis } from '../lib/search'
import { genderize } from '../lib/gender'
import { THEME_BY_ID } from '../data/themes'
import type { ChatMessage } from '../types'

const STARTERS = [
  'Estou ansioso(a) e não consigo descansar',
  'O que a Bíblia diz sobre perdoar quem me machucou?',
  'Explique o Salmo 23 de um jeito simples',
  'Como saber a vontade de Deus para uma decisão?',
  'Ore comigo pela minha família',
  'Quem foi Rute e o que aprendo com ela?',
]

/** Starters from the themes chosen in the welcome screens, then the general ones. */
function startersFor(themeIds: string[]): string[] {
  const mine = themeIds
    .map((id) => THEME_BY_ID[id])
    .filter(Boolean)
    .slice(0, 3)
    .map((t) => `Quero conversar sobre ${t.name.toLowerCase()}`)
  return [...mine, ...STARTERS].slice(0, 6)
}

export default function Chat() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const store = useStore()
  const { data } = store
  const profile = data.profile
  const firstName = profile?.name.split(' ')[0] ?? ''
  const conversation = data.conversations.find((c) => c.id === id)
  const messages = conversation?.messages ?? []

  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // leaving the screen (or opening another conversation) stops the reply; what arrived stays saved
  const sendingTo = useRef<string | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    if (sendingTo.current && sendingTo.current !== id) abort.current?.abort()
  }, [id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, messages[messages.length - 1]?.text])

  // a prompt sent from another screen ("Conversar sobre este versículo", "Orar por este pedido")
  const sentPrompt = useRef<string | null>(null)
  useEffect(() => {
    const prompt = (location.state as { prompt?: string } | null)?.prompt
    if (prompt && sentPrompt.current !== prompt && !busy) {
      sentPrompt.current = prompt
      navigate(location.pathname, { replace: true, state: null })
      void send(prompt)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state])

  async function send(raw: string) {
    const text = raw.trim()
    if (!text || busy) return
    setDraft('')

    const userMsg: ChatMessage = { id: uid(), role: 'user', text, createdAt: Date.now() }
    // a new conversation starts here when the screen has none
    let cid = conversation?.id
    const history = [...messages, userMsg]
    if (!cid) {
      cid = store.startConversation(userMsg)
      navigate(`/conversa/${cid}`, { replace: true })
    } else {
      store.addMessage(cid, userMsg)
    }

    const turn = history.filter((m) => m.role === 'user').length
    const reply: ChatMessage = { id: uid(), role: 'assistant', text: '', createdAt: Date.now(), source: 'ia' }
    const fromLibrary = (note: string) => {
      const answer = libraryReply(text, firstName, profile?.gender ?? 'n', turn)
      return { ...reply, source: 'biblioteca' as const, text: note ? `${answer}\n\n*${note}*` : answer }
    }

    // free messages are over for today: the library still answers, and the paywall explains the rest.
    // Someone who may be in crisis is never stopped by the limit.
    const crisis = looksLikeCrisis(text)
    if (store.messagesLeft() <= 0 && !crisis) {
      store.addMessage(cid, fromLibrary('Esta resposta veio da biblioteca de versículos do app. Suas conversas grátis de hoje voltam amanhã.'))
      store.openPaywall('chat')
      return
    }

    store.addMessage(cid, reply)
    sendingTo.current = cid
    setBusy(true)
    const ctrl = new AbortController()
    abort.current = ctrl
    let got = ''
    try {
      got = await streamReply(
        data.settings.aiEndpoint,
        history,
        profile,
        (t) => {
          got = t
          store.setMessageText(cid!, reply.id, t)
        },
        ctrl.signal,
      )
      if (!got.trim()) store.setMessageText(cid, reply.id, '*Não veio resposta. Tente de novo.*')
      // only answered messages count toward the free limit
      else if (!crisis) store.countMessage()
    } catch (e) {
      if (ctrl.signal.aborted) {
        if (!got) store.setMessageText(cid, reply.id, '*Resposta interrompida.*')
        return
      }
      if (e instanceof ChatError && !e.offline) {
        store.setMessageText(cid, reply.id, `*${e.message}*`)
      } else {
        const lib = fromLibrary('Não consegui me conectar agora, então esta resposta veio da biblioteca de versículos do app.')
        store.setMessageText(cid, reply.id, lib.text)
      }
    } finally {
      setBusy(false)
      abort.current = null
      sendingTo.current = null
    }
  }

  const left = store.messagesLeft()
  const empty = messages.length === 0

  return (
    <>
      <TopBar
        title={empty ? 'Conversar' : conversation!.title}
        subtitle={empty ? 'Pergunte, desabafe, peça uma oração' : undefined}
        left={
          <Link to="/conversas" className="iconbtn ghost" aria-label="Minhas conversas">
            <IconList />
          </Link>
        }
        right={
          !empty && (
            <Link to="/conversa" className="iconbtn ghost" aria-label="Nova conversa">
              <IconPlus />
            </Link>
          )
        }
      />
      <main className="content chat">
        {empty ? (
          <div className="chat-empty">
            <div className="lamp-orb" aria-hidden>
              <IconLamp />
            </div>
            <h2>{firstName ? `Oi, ${firstName}. ` : ''}Sobre o que vamos conversar?</h2>
            <p className="muted">
              Conte o que você está vivendo ou pergunte qualquer coisa sobre a Bíblia. A resposta vem com
              versículos e, se você quiser, uma oração.
            </p>
            <div className="starters">
              {startersFor(profile?.themeIds ?? []).map((s) => genderize(s, profile?.gender ?? 'n')).map((s) => (
                <button key={s} className="starter" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="messages" aria-live="polite">
            {messages.map((m, i) =>
              m.role === 'user' ? (
                <div key={m.id}>
                  <div className="msg user">{m.text}</div>
                  {looksLikeCrisis(m.text) && <CareNotice gender={profile?.gender} />}
                </div>
              ) : (
                <div key={m.id} className="msg bot">
                  <div className="bot-avatar" aria-hidden>
                    <IconLamp />
                  </div>
                  <div className="bot-body">
                    {m.text ? <Rich text={m.text} /> : <span className="typing" aria-label="Escrevendo">
                      <i /><i /><i />
                    </span>}
                    {m.text && !(busy && i === messages.length - 1) && (
                      <MessageActions text={m.text} title={messages[i - 1]?.text ?? 'Oração'} />
                    )}
                  </div>
                </div>
              ),
            )}
            {!busy && messages[messages.length - 1]?.role === 'assistant' && (
              <div className="followups">
                {['Ore comigo sobre isso', 'Me dê mais versículos', 'Como aplico isso hoje?'].map((f) => (
                  <button key={f} className="chip" onClick={() => send(f)}>
                    {f}
                  </button>
                ))}
                <button
                  className="chip"
                  onClick={() => {
                    const firstAsk = messages.find((m) => m.role === 'user')?.text ?? ''
                    navigate(`/buscar?q=${encodeURIComponent(firstAsk.slice(0, 200))}`)
                  }}
                >
                  ▶ Estudos e pregações
                </button>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </main>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          void send(draft)
        }}
      >
        {left !== Infinity && (
          <div className="composer-hint">
            {left > 0 ? (
              <>
                {left} {left === 1 ? 'conversa grátis' : 'conversas grátis'} hoje ·{' '}
              </>
            ) : (
              <>Conversas grátis de hoje encerradas · </>
            )}
            <button type="button" className="linkbtn" onClick={() => store.openPaywall('chat')}>
              Premium
            </button>
          </div>
        )}
        <div className="composer-row">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={2000}
            placeholder="Escreva sua mensagem…"
            onChange={(e) => {
              setDraft(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px'
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                e.preventDefault()
                void send(draft)
              }
            }}
          />
          {busy ? (
            <button type="button" className="sendbtn" onClick={() => abort.current?.abort()} aria-label="Parar">
              <IconStop />
            </button>
          ) : (
            <button type="submit" className="sendbtn" disabled={!draft.trim()} aria-label="Enviar">
              <IconSend />
            </button>
          )}
        </div>
        <p className="composer-note">A IA pode errar. Confira sempre na sua Bíblia.</p>
      </form>
    </>
  )
}
