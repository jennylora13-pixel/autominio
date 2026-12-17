import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { fetchVideos, youtubeSearchUrl, type Video, type VideoKind } from '../lib/api'

const KINDS: [VideoKind, string][] = [
  ['estudo', 'Estudos bíblicos'],
  ['pregacao', 'Pregações'],
]

/** Bible studies and sermons on YouTube about a theme. */
export default function Videos({ tema }: { tema: string }) {
  const { data } = useStore()
  const [kind, setKind] = useState<VideoKind>('estudo')
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    setVideos(null)
    setFailed(false)
    fetchVideos(data.settings.aiEndpoint, tema, kind)
      .then((v) => alive && setVideos(v))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [tema, kind, data.settings.aiEndpoint])

  const link = youtubeSearchUrl(tema, kind)

  return (
    <section className="videos">
      <h2 className="sec-title">No YouTube</h2>
      <div className="seg small">
        {KINDS.map(([k, label]) => (
          <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
      </div>
      {failed ? (
        <a className="btn block" href={link} target="_blank" rel="noopener noreferrer">
          ▶ Ver {kind === 'estudo' ? 'estudos' : 'pregações'} sobre “{tema}” no YouTube
        </a>
      ) : videos === null ? (
        <div className="video-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="video skeleton" />
          ))}
        </div>
      ) : (
        <>
          <div className="video-list">
            {videos.map((v) => (
              <a key={v.id} className="video" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer">
                <img src={v.thumb} alt="" loading="lazy" />
                <span className="video-info">
                  <b>{v.titulo}</b>
                  <span>{v.canal}</span>
                </span>
              </a>
            ))}
          </div>
          <a className="linkbtn more" href={link} target="_blank" rel="noopener noreferrer">
            Ver mais no YouTube
          </a>
        </>
      )}
      <p className="fine">
        Vídeos de outros canais, escolhidos pela busca do YouTube. Confira sempre o que é ensinado com a Bíblia.
      </p>
    </section>
  )
}
