import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import TopBar from '../components/TopBar'
import Videos from '../components/Videos'
import CareNotice from '../components/CareNotice'
import { IconChat, IconSearch, IconShare } from '../components/icons'
import { useStore } from '../store'
import { ApiError, searchBible, searchLibrary, type SearchResult } from '../lib/api'
import { looksLikeCrisis } from '../lib/search'
import { share } from '../lib/share'

const EXAMPLES = [
  'O que a Bíblia diz sobre ansiedade?',
  'Quem foi Ester?',
  'Perdoar 70 vezes 7',
  'Como orar',
  'Dízimo',
  'Promessas para a família',
]

export default function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const navigate = useNavigate()
  const store = useStore()
  const { data } = store
  const [draft, setDraft] = useState(q)
  const [result, setResult] = useState<SearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(q)
    if (!q) {
      setResult(null)
      return
    }
    let alive = true
    setLoading(true)
    setError('')
    setResult(null)
    // searches share the free daily limit with the conversation; the library answers when it's over
    const run = async () => {
      if (store.messagesLeft() <= 0 && !looksLikeCrisis(q)) {
        store.openPaywall('chat')
        return searchLibrary(q)
      }
      try {
        const r = await searchBible(data.settings.aiEndpoint, q)
        store.countMessage()
        return r
      } catch (e) {
        if (e instanceof ApiError && !e.offline) throw e
        return searchLibrary(q)
      }
    }
    run()
      .then((r) => alive && setResult(r))
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const go = (text: string) => text.trim() && setParams({ q: text.trim() })
  const talk = (prompt: string) => navigate('/conversa', { state: { prompt } })

  return (
    <>
      <TopBar title="Buscar na Bíblia" subtitle="A Palavra como única fonte" />
      <main className="content">
        <form
          className="searchbar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            go(draft)
          }}
        >
          <IconSearch />
          <input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Pergunta, tema, palavra ou versículo"
            enterKeyHint="search"
            maxLength={300}
          />
          {draft && (
            <button className="linkbtn" type="submit">
              Buscar
            </button>
          )}
        </form>

        {!q && (
          <div className="examples">
            <p className="muted">Busque como no Google, mas a resposta vem só da Bíblia:</p>
            <div className="chips wrap">
              {EXAMPLES.map((e) => (
                <button key={e} className="chip" onClick={() => go(e)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}

        {q && looksLikeCrisis(q) && <CareNotice gender={data.profile?.gender} />}
        {loading && (
          <div className="results">
            <div className="skeleton block" />
            <div className="skeleton block" />
            <div className="skeleton block" />
          </div>
        )}
        {error && <div className="notice">{error}</div>}

        {result && (
          <div className="results">
            <section className={'answer' + (result.biblia_fala_diretamente ? '' : ' indirect')}>
              <div className="kicker">{result.fonte === 'ia' ? 'O que a Bíblia diz' : 'Biblioteca do app'}</div>
              <p>{result.resumo}</p>
            </section>

            {result.passagens.map((p) => (
              <article key={p.referencia} className="passage">
                <h3>{p.referencia}</h3>
                <p className="passage-text">{p.texto}</p>
                <p className="passage-why">{p.porque}</p>
                <div className="msg-actions">
                  <button className="mini" onClick={() => talk(`Me explique ${p.referencia}: “${p.texto}”`)}>
                    <IconChat /> Conversar
                  </button>
                  <button className="mini" onClick={() => share(p.referencia, `“${p.texto}” (${p.referencia})\n\n— encontrado no app Lâmpada`)}>
                    <IconShare /> Enviar
                  </button>
                </div>
              </article>
            ))}

            {result.passagens.length > 0 && <Videos tema={result.tema || q} />}
          </div>
        )}
      </main>
    </>
  )
}
