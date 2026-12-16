import type { Lang, Level } from '../content/types'
import { getAccount } from './account'
import { api, ApiError } from './api'

export type AiInput = { scenario: string; lang?: Lang; level: Level; history: { role: 'user' | 'assistant'; text: string }[]; userText: string }
export type AiReply = {
  reply: string
  corrections: { wrong: string; right: string; note_fr?: string }[]
  missed: { en: string; fr: string }[]
  suggestions: string[]
}

const LOGIN = 'Connecte-toi pour parler à l’IA.'

/** Conversation IA : passe par le compte (quota par personne côté serveur). */
export async function askAi(input: AiInput, doFetch?: typeof fetch): Promise<AiReply> {
  if (!(await getAccount())) throw new Error(LOGIN)
  let data: Partial<AiReply> | null
  try {
    data = await api<Partial<AiReply>>('/api/ai', { method: 'POST', body: input }, doFetch)
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) throw new Error(LOGIN)
      if (e.status === 0) throw new Error('Pas de connexion : la conversation IA a besoin du réseau.')
    }
    throw e
  }
  if (!data || typeof data.reply !== 'string') throw new Error('Réponse illisible du service.')
  return { reply: data.reply, corrections: data.corrections ?? [], missed: data.missed ?? [], suggestions: data.suggestions ?? [] }
}
