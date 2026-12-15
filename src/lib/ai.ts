import type { Lang, Level } from '../content/types'
import { db } from './db'

export type AiConfig = { url: string; token: string }
export type AiInput = { scenario: string; lang?: Lang; level: Level; history: { role: 'user' | 'assistant'; text: string }[]; userText: string }
export type AiReply = {
  reply: string
  corrections: { wrong: string; right: string; note_fr?: string }[]
  missed: { en: string; fr: string }[]
  suggestions: string[]
}

export async function getAiConfig(): Promise<AiConfig> {
  const v = (await db.meta.get('ai'))?.value as Partial<AiConfig> | undefined
  return { url: v?.url ?? '', token: v?.token ?? '' }
}

export async function setAiConfig(cfg: AiConfig): Promise<void> {
  await db.meta.put({ key: 'ai', value: { url: cfg.url.trim(), token: cfg.token.trim() } })
}

export async function askAi(cfg: AiConfig, input: AiInput, doFetch: typeof fetch = fetch): Promise<AiReply> {
  if (!cfg.url || !cfg.token) throw new Error("L'IA n'est pas configurée (adresse et jeton dans les réglages).")
  let res: Response
  try {
    res = await doFetch(cfg.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-token': cfg.token },
      body: JSON.stringify(input),
    })
  } catch {
    throw new Error('Pas de connexion : la conversation IA a besoin du réseau.')
  }
  const data = (await res.json().catch(() => null)) as (Partial<AiReply> & { error?: string }) | null
  if (!res.ok) throw new Error(data?.error ?? `Erreur du service (${res.status}).`)
  if (!data || typeof data.reply !== 'string') throw new Error('Réponse illisible du service.')
  return { reply: data.reply, corrections: data.corrections ?? [], missed: data.missed ?? [], suggestions: data.suggestions ?? [] }
}
