/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CHECKOUT_ANUAL?: string
  readonly VITE_CHECKOUT_MENSAL?: string
  /** Full address of the chat server, e.g. https://api.lampada.app/api/conversa */
  readonly VITE_API_URL?: string
}
