import { listScenarios } from '../content'
import type { Lang, Phrase } from '../content/types'
import { db } from './db'
import { dueCards, reviewCard } from './srs'

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

function hash(s: string): string {
  let h = 5381
  for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0
  return h.toString(36)
}

const toPhrase = (r: { id: string; en: string; fr: string; lang?: string }): Phrase => ({ ...r, lang: r.lang as Lang | undefined, audio: '', hint: '', vocab: [] })

/** Une phrase proposée par l'IA : stockée une fois, puis programmée à la révision. */
export async function addExtraPhrase(p: { en: string; fr: string }, lang: Lang = 'en'): Promise<Phrase> {
  const id = `ai-${lang}-${hash(norm(p.en))}`
  const row = { id, lang, en: p.en.trim(), fr: p.fr.trim() }
  if (!(await db.extra.get(id))) await db.extra.put(row)
  await reviewCard(id, 'again')
  return toPhrase((await db.extra.get(id))!)
}

export async function findAnyPhrase(id: string): Promise<Phrase | undefined> {
  for (const s of listScenarios()) for (const list of Object.values(s.variants)) {
    const p = list.find((x) => x.id === id)
    if (p) return p
  }
  const row = await db.extra.get(id)
  return row ? toPhrase(row) : undefined
}

/** Phrases à revoir dont le contenu existe encore (les cartes orphelines sont ignorées). */
export async function duePhrases(now: Date = new Date()): Promise<Phrase[]> {
  const found = await Promise.all((await dueCards(now)).map((id) => findAnyPhrase(id)))
  return found.filter((p): p is Phrase => !!p)
}
