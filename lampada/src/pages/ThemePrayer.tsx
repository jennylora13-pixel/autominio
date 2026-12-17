import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import TopBar from '../components/TopBar'
import AudioPlayer from '../components/AudioPlayer'
import { IconBookmark, IconChat, IconCheck, IconChevronLeft, IconShare } from '../components/icons'
import { useStore } from '../store'
import { THEME_BY_ID } from '../data/themes'
import { themePrayer } from '../lib/library'
import { usePrayerAudio } from '../lib/speech'
import { share } from '../lib/share'
import { todayISO } from '../lib/format'

export default function ThemePrayer() {
  const { themeId } = useParams()
  const navigate = useNavigate()
  const { data, savePrayer, togglePrayedToday } = useStore()
  const theme = themeId ? THEME_BY_ID[themeId] : undefined
  const gender = data.profile?.gender ?? 'n'
  const paragraphs = useMemo(() => (theme ? themePrayer(theme, gender) : []), [theme, gender])
  const audio = usePrayerAudio(paragraphs, data.settings.audioMusic)
  const [saved, setSaved] = useState(false)
  if (!theme) return <Navigate to="/oracoes" replace />
  const prayed = data.prayedDays.includes(todayISO())

  return (
    <>
      <TopBar
        title={`${theme.emoji} ${theme.name}`}
        subtitle="Oração com a Palavra"
        left={
          <button className="iconbtn ghost" onClick={() => navigate(-1)} aria-label="Voltar">
            <IconChevronLeft />
          </button>
        }
      />
      <main className="content">
        <AudioPlayer paragraphs={paragraphs} state={audio.state} onPlay={audio.play} onPause={audio.pause} onStop={audio.stop} />
        <div className="prayer-text big">
          {paragraphs.map((p, i) => (
            <p key={i} className={audio.current === i ? 'reading' : ''}>
              {p}
            </p>
          ))}
        </div>
        <div className="btn-row wrap">
          <button className={'btn' + (prayed ? ' ok' : ' primary')} onClick={() => !prayed && togglePrayedToday()}>
            <IconCheck /> {prayed ? 'Orei hoje' : 'Amém, orei hoje'}
          </button>
          <button
            className="btn"
            disabled={saved}
            onClick={() => {
              savePrayer(`Oração: ${theme.name}`, paragraphs)
              setSaved(true)
            }}
          >
            <IconBookmark /> {saved ? 'Salva' : 'Salvar'}
          </button>
          <button className="btn" onClick={() => share(`Oração: ${theme.name}`, paragraphs.join('\n\n'))}>
            <IconShare /> Enviar
          </button>
        </div>
        <button
          className="btn block soft"
          onClick={() =>
            navigate('/conversa', {
              state: { prompt: `Quero conversar sobre ${theme.name.toLowerCase()}. Me ajude a orar pela minha situação.` },
            })
          }
        >
          <IconChat /> Conversar sobre a minha situação
        </button>
      </main>
    </>
  )
}
