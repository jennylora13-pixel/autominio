import { useRef, useState, type ReactNode } from 'react'
import { useOutletContext } from 'react-router-dom'
import TopBar from '../components/TopBar'
import { useStore } from '../store'
import type { AppData, Gender, ThemeMode } from '../types'
import type { useTheme } from '../lib/useTheme'
import { FREE_MESSAGES_PER_DAY } from '../lib/premium'

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <h2>{title}</h2>
      <div className="card">{children}</div>
    </section>
  )
}

export default function Settings() {
  const theme = useOutletContext<ReturnType<typeof useTheme>>()
  const store = useStore()
  const { data } = store
  const profile = data.profile!
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `lampada-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importData(f: File) {
    try {
      const parsed = JSON.parse(await f.text()) as AppData
      if (!parsed || typeof parsed !== 'object' || !('conversations' in parsed)) throw new Error()
      store.replaceAll(parsed)
      setMsg('Backup restaurado.')
    } catch {
      setMsg('Este arquivo não é um backup do Lâmpada.')
    }
  }

  return (
    <>
      <TopBar title="Ajustes" />
      <main className="content">
        <Group title="Você">
          <label className="field">
            <span>Nome</span>
            <input value={profile.name} maxLength={40} onChange={(e) => store.updateProfile({ name: e.target.value })} />
          </label>
          <div className="field">
            <span>Tratamento</span>
            <div className="seg small">
              {(
                [
                  ['f', 'Mulher'],
                  ['m', 'Homem'],
                ] as [Gender, string][]
              ).map(([g, label]) => (
                <button key={g} className={profile.gender === g ? 'on' : ''} onClick={() => store.updateProfile({ gender: g })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </Group>

        <Group title="Premium">
          {data.premium.active ? (
            <p>
              <b>Premium ativo</b>
              {data.premium.test ? ' (modo de teste)' : ''}. Conversas sem limite e oração em áudio.
            </p>
          ) : (
            <>
              <p className="muted">
                No plano gratuito você tem {FREE_MESSAGES_PER_DAY} conversas com a IA por dia, versículo do dia,
                orações por tema e pedidos de oração.
              </p>
              <button className="btn primary block" onClick={() => store.openPaywall('ajustes')}>
                Conhecer o Premium
              </button>
            </>
          )}
          <label className="toggle">
            <input
              type="checkbox"
              checked={data.premium.test}
              onChange={(e) =>
                store.setPremium(e.target.checked ? { active: true, plan: 'teste', test: true } : { active: false, plan: null, test: false })
              }
            />
            <span>Modo de teste: liberar o Premium sem cobrança</span>
          </label>
        </Group>

        <Group title="Aparência">
          <div className="seg small">
            {(
              [
                ['light', 'Claro'],
                ['dark', 'Escuro'],
                ['system', 'Automático'],
              ] as [ThemeMode, string][]
            ).map(([m, label]) => (
              <button key={m} className={theme.mode === m ? 'on' : ''} onClick={() => theme.setMode(m)}>
                {label}
              </button>
            ))}
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={data.settings.audioMusic}
              onChange={(e) => store.updateSettings({ audioMusic: e.target.checked })}
            />
            <span>Fundo sonoro suave nas orações em áudio</span>
          </label>
        </Group>

        <Group title="Conversa com IA">
          <label className="field">
            <span>Endereço do servidor</span>
            <input
              value={data.settings.aiEndpoint}
              onChange={(e) => store.updateSettings({ aiEndpoint: e.target.value.trim() })}
              inputMode="url"
            />
          </label>
          <p className="fine">
            Sem o servidor, o app responde com a biblioteca de versículos que vem dentro dele.
          </p>
        </Group>

        <Group title="Seus dados">
          <p className="fine">Tudo fica só neste aparelho. Faça um backup para não perder suas conversas.</p>
          <div className="btn-row wrap">
            <button className="btn" onClick={exportData}>
              Exportar backup
            </button>
            <button className="btn" onClick={() => file.current?.click()}>
              Importar backup
            </button>
            <button
              className="btn danger"
              onClick={() => confirm('Apagar conversas, orações salvas e pedidos?') && store.clearAll()}
            >
              Apagar tudo
            </button>
          </div>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])}
          />
          {msg && <div className="notice">{msg}</div>}
        </Group>

        <Group title="Sobre">
          <p className="fine">
            As respostas são geradas por inteligência artificial e podem conter erros: confira sempre os
            versículos na sua Bíblia. O Lâmpada não substitui o cuidado da sua igreja, de um pastor ou de
            profissionais de saúde. Em crise, ligue <b>CVV 188</b> (Brasil) ou <b>SNS 24 808 24 24</b>{' '}
            (Portugal).
          </p>
          <p className="fine">Textos bíblicos na tradição Almeida.</p>
        </Group>
      </main>
    </>
  )
}
