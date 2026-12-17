import { THEMES } from '../data/themes'
import type { Gender, Theme, ThemeVerse } from '../types'
import { genderize } from './gender'
import { findThemes, looksLikeCrisis } from './search'
import { todayISO } from './format'

const ALL_VERSES: (ThemeVerse & { theme: Theme })[] = THEMES.flatMap((theme) =>
  theme.verses.map((v) => ({ ...v, theme })),
)

/** The same verse for everyone on a given day, changing every day. */
export function verseOfTheDay(iso = todayISO()): ThemeVerse & { theme: Theme } {
  const day = Math.floor(new Date(iso + 'T12:00:00').getTime() / 86400000)
  // a stride coprime with the list size walks through every verse before repeating, mixing themes
  const stride = 7
  return ALL_VERSES[(day * stride) % ALL_VERSES.length]
}

/** A prayer built from a theme of the library, one paragraph per item. */
export function themePrayer(theme: Theme, gender: Gender): string[] {
  const verses = theme.verses.slice(0, 3)
  return [
    `Pai, eu venho diante de Ti ${theme.opening}.`,
    ...verses.map((v) => `A Tua Palavra diz: “${v.text}” (${v.ref}). Por isso eu declaro: ${v.declaration}`),
    theme.closing,
    'Em nome de Jesus, amém.',
  ].map((p) => genderize(p, gender))
}

/**
 * Answer from the offline library, used when the AI can't be reached or the free
 * messages of the day are over. Uses the same light markup as the AI replies.
 */
export function libraryReply(text: string, name: string, gender: Gender, turn: number): string {
  if (looksLikeCrisis(text)) {
    return genderize(
      [
        `${name ? name + ', o' : 'O'} que você está sentindo é muito sério, e eu fico feliz que você falou. A sua vida importa muito para Deus e para as pessoas ao seu redor.`,
        '**Fale com alguém agora:** CVV **188** (Brasil, 24 horas, gratuito, também em cvv.org.br) ou SNS 24 **808 24 24** (Portugal). Em perigo imediato, ligue **192** ou **112**. Se puder, chame alguém de confiança para ficar com você.',
        '> Perto está o Senhor dos que têm o coração quebrantado e salva os contritos de espírito. (Salmos 34:18)',
        'Você não está sozinho(a). Pai, segura agora a vida de quem está escrevendo, traz alívio e coloca pessoas por perto. Em nome de Jesus, amém.',
      ].join('\n\n'),
      gender,
    )
  }
  const theme = findThemes(text, 1)[0]
  if (!theme) {
    return genderize(
      `${name ? name + ', e' : 'E'}u quero te ajudar com a Palavra. Conte em poucas palavras o que você está vivendo ou sentindo, por exemplo **ansiedade**, **medo**, **cansaço**, **família**, **trabalho** ou **perdão**, que eu te mostro o que a Bíblia diz sobre isso.\n\nVocê também pode escolher um tema em **Orações** e orar com os versículos.`,
      gender,
    )
  }
  // vary the verses when the same theme comes up again in the conversation
  const start = turn % theme.verses.length
  const picks = [theme.verses[start], theme.verses[(start + 1) % theme.verses.length]]
  const quotes = picks.map((v) => `> ${v.text} (${v.ref})`).join('\n')
  return genderize(
    [
      `Obrigado por me contar, ${name || 'de coração'}. Sobre **${theme.name.toLowerCase()}**, a Palavra diz:`,
      quotes,
      `Por isso você pode declarar: *${picks[0].declaration}*`,
      `Se quiser, ore assim comigo: Pai, eu venho diante de Ti ${theme.opening}. ${theme.closing} Em nome de Jesus, amém.`,
    ].join('\n\n'),
    gender,
  )
}
