import { useState } from 'react'
import { useStore } from '../store'
import { THEMES } from '../data/themes'
import { IconLamp } from '../components/icons'
import type { Gender } from '../types'

/** Three short questions before the first conversation. Answers stay on the device. */
export default function Onboarding() {
  const { saveProfile } = useStore()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [gender, setGender] = useState<Gender>('n')
  const [themeIds, setThemeIds] = useState<string[]>([])

  const finish = () => saveProfile({ name: name.trim(), gender, themeIds, completedAt: Date.now() })
  const toggle = (id: string) =>
    setThemeIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-5)))

  return (
    <div className="onb">
      {step > 0 && (
        <div className="onb-progress" aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} className={i <= step ? 'on' : ''} />
          ))}
        </div>
      )}

      {step === 0 && (
        <div className="onb-body center">
          <div className="lamp-orb big" aria-hidden>
            <IconLamp />
          </div>
          <h1>Lâmpada</h1>
          <p className="onb-verse">
            “Lâmpada para os meus pés é a tua palavra e luz para o meu caminho.”
            <span>Salmo 119:105</span>
          </p>
          <p className="muted">
            Converse sobre a Bíblia, conte o que você está vivendo e receba versículos e orações para o seu
            dia.
          </p>
          <button className="btn primary block" onClick={() => setStep(1)}>
            Começar
          </button>
        </div>
      )}

      {step === 1 && (
        <form
          className="onb-body"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) setStep(2)
          }}
        >
          <h2>Como você gosta de ser chamado(a)?</h2>
          <input
            className="onb-input"
            autoFocus
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome"
          />
          <button className="btn primary block" disabled={!name.trim()}>
            Continuar
          </button>
        </form>
      )}

      {step === 2 && (
        <div className="onb-body">
          <h2>{name.trim().split(' ')[0]}, você é…</h2>
          <p className="muted">Assim as orações e respostas falam com você do jeito certo.</p>
          <div className="onb-options">
            {(
              [
                ['f', 'Mulher'],
                ['m', 'Homem'],
              ] as [Gender, string][]
            ).map(([g, label]) => (
              <button
                key={g}
                className={'option' + (gender === g ? ' on' : '')}
                onClick={() => {
                  setGender(g)
                  setStep(3)
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="onb-body">
          <h2>O que você quer levar a Deus agora?</h2>
          <p className="muted">Escolha até 5. Você pode conversar sobre qualquer assunto depois.</p>
          <div className="onb-chips">
            {THEMES.map((t) => (
              <button key={t.id} className={'chip' + (themeIds.includes(t.id) ? ' active' : '')} onClick={() => toggle(t.id)}>
                {t.emoji} {t.name}
              </button>
            ))}
          </div>
          <button className="btn primary block sticky" onClick={finish}>
            {themeIds.length ? 'Entrar' : 'Pular e entrar'}
          </button>
          <p className="fine">Suas respostas e conversas ficam só neste aparelho.</p>
        </div>
      )}
    </div>
  )
}
