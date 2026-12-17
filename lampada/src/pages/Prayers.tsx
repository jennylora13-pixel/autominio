import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import TopBar from '../components/TopBar'
import { IconChat, IconCheck, IconShare, IconTrash } from '../components/icons'
import { useStore } from '../store'
import { THEMES } from '../data/themes'
import { relativeDate } from '../lib/format'
import { share } from '../lib/share'

type Tab = 'temas' | 'pedidos' | 'salvas'

export default function Prayers() {
  const { data, addRequest, toggleAnswered, deleteRequest, deleteSaved } = useStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('temas')
  const [request, setRequest] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const pending = data.requests.filter((r) => !r.answeredAt)
  const answered = data.requests.filter((r) => r.answeredAt)

  return (
    <>
      <TopBar title="Orações" subtitle="Ore com a Palavra, guarde seus pedidos" />
      <main className="content">
        <div className="seg" role="tablist">
          {(
            [
              ['temas', 'Por tema'],
              ['pedidos', `Pedidos${pending.length ? ` (${pending.length})` : ''}`],
              ['salvas', 'Salvas'],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'temas' && (
          <div className="theme-grid">
            {THEMES.map((t) => (
              <Link key={t.id} to={`/oracoes/${t.id}`} className="theme-btn">
                <span className="emoji">{t.emoji}</span>
                <span>{t.name}</span>
              </Link>
            ))}
          </div>
        )}

        {tab === 'pedidos' && (
          <>
            <form
              className="add-row"
              onSubmit={(e) => {
                e.preventDefault()
                if (!request.trim()) return
                addRequest(request.trim())
                setRequest('')
              }}
            >
              <input
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                placeholder="Pelo que você quer orar?"
                maxLength={300}
              />
              <button className="btn primary" disabled={!request.trim()}>
                Adicionar
              </button>
            </form>
            {data.requests.length === 0 && (
              <p className="empty">Anote aqui seus pedidos de oração e marque quando Deus responder.</p>
            )}
            {[...pending, ...answered].map((r) => (
              <div key={r.id} className={'card request' + (r.answeredAt ? ' done' : '')}>
                <button
                  className={'check round' + (r.answeredAt ? ' on' : '')}
                  aria-label={r.answeredAt ? 'Marcar como pendente' : 'Marcar como respondido'}
                  onClick={() => toggleAnswered(r.id)}
                >
                  <IconCheck />
                </button>
                <div className="row-main">
                  <p>{r.text}</p>
                  <span className="meta">
                    {r.answeredAt ? `Respondido ${relativeDate(r.answeredAt)}` : `Desde ${relativeDate(r.createdAt)}`}
                  </span>
                </div>
                {!r.answeredAt && (
                  <button
                    className="iconbtn ghost"
                    aria-label="Orar por este pedido"
                    onClick={() => navigate('/conversa', { state: { prompt: `Ore comigo por este pedido: ${r.text}` } })}
                  >
                    <IconChat />
                  </button>
                )}
                <button className="iconbtn ghost" aria-label="Apagar pedido" onClick={() => deleteRequest(r.id)}>
                  <IconTrash />
                </button>
              </div>
            ))}
          </>
        )}

        {tab === 'salvas' &&
          (data.saved.length === 0 ? (
            <p className="empty">
              Toque em <b>Salvar</b> numa resposta da conversa ou numa oração para guardar aqui.
            </p>
          ) : (
            data.saved.map((s) => (
              <div key={s.id} className="card">
                <button className="saved-head" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                  <h3>{s.title}</h3>
                  <span className="meta">{relativeDate(s.createdAt)}</span>
                </button>
                {open === s.id && (
                  <>
                    <div className="prayer-text">
                      {s.paragraphs.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                    <div className="btn-row">
                      <button className="btn" onClick={() => share(s.title, s.paragraphs.join('\n\n'))}>
                        <IconShare /> Enviar
                      </button>
                      <button className="btn danger" onClick={() => deleteSaved(s.id)}>
                        <IconTrash /> Apagar
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          ))}
      </main>
    </>
  )
}
