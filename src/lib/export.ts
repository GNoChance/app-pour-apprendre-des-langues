import type { Card } from 'ts-fsrs'
import { db, type MetaRow } from './db'

const VERSION = 1

type Dump = { version: number; exportedAt: string; cards: { id: string; card: Card }[]; meta: MetaRow[] }

export async function exportProgress(): Promise<string> {
  const dump: Dump = {
    version: VERSION,
    exportedAt: new Date().toISOString(),
    cards: (await db.cards.toArray()).map(({ id, card }) => ({ id, card })),
    meta: await db.meta.toArray(),
  }
  return JSON.stringify(dump)
}

const revive = (c: Card): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined })

export async function importProgress(json: string): Promise<void> {
  let data: unknown
  try { data = JSON.parse(json) } catch { throw new Error('fichier invalide : JSON illisible') }
  if (typeof data !== 'object' || data === null) throw new Error('fichier invalide')
  const d = data as Partial<Dump>
  if (d.version !== VERSION) throw new Error(`version non supportée : ${String(d.version)} (attendu ${VERSION})`)
  if (!Array.isArray(d.cards) || !Array.isArray(d.meta)) throw new Error('fichier invalide : cartes ou réglages manquants')
  const cards = d.cards.map(({ id, card }) => {
    if (typeof id !== 'string' || typeof card !== 'object' || card === null) throw new Error('fichier invalide : carte mal formée')
    const c = revive(card)
    if (Number.isNaN(c.due.getTime())) throw new Error('fichier invalide : date de carte illisible')
    return { id, card: c, due: c.due.getTime() }
  })
  await db.transaction('rw', db.cards, db.meta, async () => {
    await db.cards.clear()
    await db.meta.clear()
    await db.cards.bulkPut(cards)
    await db.meta.bulkPut(d.meta as MetaRow[])
  })
}
