import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { plainParagraphs } from '../lib/markup'
import { speechSupported, usePrayerAudio } from '../lib/speech'
import { share } from '../lib/share'
import { IconBookmark, IconShare, IconStop, IconVolume } from './icons'

/** Listen, save and share buttons under a reply. */
export default function MessageActions({ text, title }: { text: string; title: string }) {
  const { savePrayer, tryPremium } = useStore()
  const paragraphs = useMemo(() => plainParagraphs(text), [text])
  const audio = usePrayerAudio(paragraphs, false)
  const [note, setNote] = useState('')

  function flash(msg: string) {
    setNote(msg)
    window.setTimeout(() => setNote(''), 2500)
  }

  return (
    <div className="msg-actions">
      {speechSupported && (
        <button
          className={'mini' + (audio.state !== 'idle' ? ' on' : '')}
          onClick={() =>
            audio.state === 'idle' ? tryPremium('audio') && audio.play() : audio.stop()
          }
        >
          {audio.state === 'idle' ? <IconVolume /> : <IconStop />}
          {audio.state === 'idle' ? 'Ouvir' : 'Parar'}
        </button>
      )}
      <button
        className="mini"
        onClick={() => {
          savePrayer(title, paragraphs)
          flash('Salvo em Orações › Salvas')
        }}
      >
        <IconBookmark /> Salvar
      </button>
      <button
        className="mini"
        onClick={async () => {
          const msg = await share('Lâmpada', paragraphs.join('\n\n') + '\n\n— enviado pelo app Lâmpada')
          if (msg) flash(msg)
        }}
      >
        <IconShare /> Enviar
      </button>
      {note && <span className="mini-note">{note}</span>}
    </div>
  )
}
