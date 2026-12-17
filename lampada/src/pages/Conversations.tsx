import { Link, useNavigate } from 'react-router-dom'
import TopBar from '../components/TopBar'
import { IconChevronLeft, IconPlus, IconTrash } from '../components/icons'
import { useStore } from '../store'
import { relativeDate } from '../lib/format'
import { plainParagraphs } from '../lib/markup'

export default function Conversations() {
  const { data, deleteConversation } = useStore()
  const navigate = useNavigate()

  return (
    <>
      <TopBar
        title="Minhas conversas"
        left={
          <button className="iconbtn ghost" onClick={() => navigate(-1)} aria-label="Voltar">
            <IconChevronLeft />
          </button>
        }
        right={
          <Link to="/conversa" className="iconbtn" aria-label="Nova conversa">
            <IconPlus />
          </Link>
        }
      />
      <main className="content">
        {data.conversations.length === 0 ? (
          <div className="empty">
            <p>Suas conversas ficam guardadas aqui, só neste aparelho.</p>
            <Link to="/conversa" className="btn primary">
              Começar uma conversa
            </Link>
          </div>
        ) : (
          data.conversations.map((c) => {
            const last = c.messages[c.messages.length - 1]
            return (
              <div key={c.id} className="card row-card">
                <Link to={`/conversa/${c.id}`} className="row-main">
                  <h3>{c.title}</h3>
                  <p className="excerpt">{last ? plainParagraphs(last.text)[0] : ''}</p>
                  <span className="meta">{relativeDate(c.updatedAt)}</span>
                </Link>
                <button
                  className="iconbtn ghost"
                  aria-label="Apagar conversa"
                  onClick={() => confirm('Apagar esta conversa?') && deleteConversation(c.id)}
                >
                  <IconTrash />
                </button>
              </div>
            )
          })
        )}
      </main>
    </>
  )
}
