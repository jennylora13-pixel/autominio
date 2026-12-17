// Plans and paid features. Prices are provisional: change them here.

export type PremiumFeature = 'chat' | 'audio'
export type PaywallReason = PremiumFeature | 'ajustes'
export type PlanId = 'anual' | 'mensal'

export interface Plan {
  id: PlanId
  name: string
  price: string
  detail: string
  badge?: string
  /** Checkout link (Stripe Payment Link, Hotmart, Kiwify…), set at build time */
  checkoutUrl: string | undefined
}

export const TRIAL_DAYS = 3

export const PLANS: Plan[] = [
  {
    id: 'anual',
    name: 'Anual',
    price: 'R$ 149,90 por ano',
    detail: 'R$ 12,49 por mês',
    badge: 'Mais escolhido · economize 50%',
    checkoutUrl: import.meta.env.VITE_CHECKOUT_ANUAL,
  },
  {
    id: 'mensal',
    name: 'Mensal',
    price: 'R$ 24,90 por mês',
    detail: 'Sem fidelidade',
    checkoutUrl: import.meta.env.VITE_CHECKOUT_MENSAL,
  },
]

/** Messages to the AI per day on the free plan. */
export const FREE_MESSAGES_PER_DAY = 5

/** Other paid features (audio) can be used this many times for free. */
export const FREE_USES = 1

export const BENEFITS = [
  'Conversas sem limite sobre a Bíblia e a sua vida',
  'Orações escritas para o que você está vivendo',
  'Oração em áudio, com fundo suave',
  'Apoie um app feito para levar a Palavra a mais pessoas',
]
