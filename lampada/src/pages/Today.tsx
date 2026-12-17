import { Link, useNavigate } from 'react-router-dom'
import { streak, useStore } from '../store'
import { verseOfTheDay } from '../lib/library'
import { genderize } from '../lib/gender'
import { share } from '../lib/share'
import { formatDate, relativeDate, todayISO } from '../lib/format'
import { IconCheck, IconChat, IconLamp, IconSearch, IconShare } from '../components/icons'
import { THEME_BY_ID } from '../data/themes'

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export default function Today() {
  const { data, togglePrayedToday } = useStore()
  const navigate = useNavigate()
  const profile = data.profile!
  const name = profile.name.split(' ')[0]
  const verse = verseOfTheDay()
  const prayed = data.prayedDays.includes(todayISO())
  const days = streak(data.prayedDays)
  const talk = (prompt: string) => navigate('/conversa', { state: { prompt } })
  const themes = profile.themeIds.map((id) => THEME_BY_ID[id]).filter(Boolean)

  return (
    <main className="content today">
      <header className="hello">
        <div className="hello-date">{formatDate(todayISO())}</div>
        <h1>
          {greeting()}, {name}
        </h1>
      </header>

      <form
        className="searchbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          const q = new FormData(e.currentTarget).get('q')?.toString().trim()
          if (q) navigate(`/buscar?q=${encodeURIComponent(q)}`)
        }}
      >
        <IconSearch />
        <input name="q" type="search" placeholder="Buscar na Bíblia: tema, pergunta, versículo" enterKeyHint="search" />
      </form>

      <section className="verse-day">
        <div className="kicker">
          <IconLamp /> Versículo do dia
        </div>
        <p className="verse-text">“{verse.text}”</p>
        <div className="verse-ref">{verse.ref}</div>
        <p className="declare">
          <b>Declare:</b> {genderize(verse.declaration, profile.gender)}
        </p>
        <div className="btn-row">
          <button
            className="btn primary"
            onClick={() =>
              talk(`Me ajude a entender ${verse.ref}: “${verse.text}” O que esse versículo diz para a minha vida hoje?`)
            }
          >
            <IconChat /> Conversar sobre ele
          </button>
          <button
            className="iconbtn"
            aria-label="Compartilhar versículo"
            onClick={() => share(verse.ref, `“${verse.text}” (${verse.ref})\n\n— versículo do dia no app Lâmpada`)}
          >
            <IconShare />
          </button>
        </div>
      </section>

      <section className="card streak-card">
        <div>
          <b>{days > 0 ? `${days} ${days === 1 ? 'dia' : 'dias'} seguidos em oração` : 'Comece hoje a sua sequência'}</b>
          <span className="muted">Marque quando separar um tempo com Deus.</span>
        </div>
        <button className={'check' + (prayed ? ' on' : '')} onClick={togglePrayedToday} aria-pressed={prayed}>
          <IconCheck /> {prayed ? 'Orei hoje' : 'Marcar'}
        </button>
      </section>

      <h2 className="sec-title">Para conversar agora</h2>
      <div className="quick">
        {themes.slice(0, 2).map((t) => (
          <button key={t.id} className="quick-card" onClick={() => talk(`Quero conversar sobre ${t.name.toLowerCase()}. O que a Bíblia diz?`)}>
            <span className="emoji">{t.emoji}</span>
            {t.name}
          </button>
        ))}
        <button className="quick-card" onClick={() => talk('Escreva uma oração curta para eu começar o meu dia com Deus.')}>
          <span className="emoji">🌅</span>
          Oração para começar o dia
        </button>
        <button className="quick-card" onClick={() => talk('Me sugira uma passagem da Bíblia para ler hoje e explique em poucas palavras.')}>
          <span className="emoji">📖</span>
          O que ler hoje
        </button>
      </div>

      {data.conversations.length > 0 && (
        <>
          <h2 className="sec-title">
            Continuar <Link to="/conversas" className="sec-link">Ver todas</Link>
          </h2>
          {data.conversations.slice(0, 2).map((c) => (
            <Link key={c.id} to={`/conversa/${c.id}`} className="card row-card">
              <div className="row-main">
                <h3>{c.title}</h3>
                <span className="meta">{relativeDate(c.updatedAt)}</span>
              </div>
            </Link>
          ))}
        </>
      )}
    </main>
  )
}
