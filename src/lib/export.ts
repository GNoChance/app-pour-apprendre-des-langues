import type { Card } from 'ts-fsrs'
import { db, type ExtraRow, type MetaRow } from './db'
import { LANGS, LEVELS, type Lang, type Level } from '../content/types'

const VERSION = 1

type Dump = { version: number; exportedAt: string; cards: { id: string; card: Card }[]; meta: MetaRow[]; extra?: ExtraRow[] }

/** Jamais exportées : session, état de synchro (propres à l'appareil) et ancienne config IA. */
const PRIVATE_KEYS = ['ai', 'account', 'syncCursor', 'xpSynced']

export async function exportProgress(): Promise<string> {
  const dump: Dump = {
    version: VERSION,
    exportedAt: new Date().toISOString(),
    cards: (await db.cards.toArray()).map(({ id, card }) => ({ id, card })),
    meta: (await db.meta.toArray()).filter((m) => !PRIVATE_KEYS.includes(m.key)),
    extra: await db.extra.toArray(),
  }
  return JSON.stringify(dump)
}

const revive = (c: Card): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined })

function cleanMeta(raw: unknown[]): MetaRow[] {
  const out: MetaRow[] = []
  for (const r of raw) {
    const { key: rawKey, value } = (r ?? {}) as MetaRow
    const [key, suffix] = String(rawKey).split(':')
    if (suffix !== undefined && (!['level', 'history', 'placed'].includes(key) || !LANGS.includes(suffix as Lang) || suffix === 'en')) {
      if (['level', 'history', 'placed'].includes(key)) throw new Error(`fichier invalide : ${key}`)
      continue
    }
    if (key === 'lang') {
      if (!LANGS.includes(value as Lang)) throw new Error('fichier invalide : lang')
    } else if (key === 'xp') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('fichier invalide : xp')
    } else if (key === 'level') {
      if (!LEVELS.includes(value as Level)) throw new Error('fichier invalide : level')
    } else if (key === 'rate') {
      if (typeof value !== 'number' || value < 0.5 || value > 1.5) throw new Error('fichier invalide : rate')
    } else if (key === 'stamps') {
      if (!Array.isArray(value) || value.some((x) => typeof x !== 'string')) throw new Error('fichier invalide : stamps')
    } else if (key === 'history') {
      const ok = Array.isArray(value) && value.every((r) => r && LEVELS.includes(r.level) && Number.isFinite(r.clean) && Number.isFinite(r.total) && r.total >= 0 && r.clean >= 0 && r.clean <= r.total)
      if (!ok) throw new Error('fichier invalide : history')
    } else if (key === 'placed') {
      if (typeof value !== 'boolean') throw new Error('fichier invalide : placed')
    } else continue
    out.push({ key: rawKey, value })
  }
  return out
}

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
  const meta = cleanMeta(d.meta)
  const extra = (Array.isArray(d.extra) ? d.extra : []).filter((x): x is ExtraRow => !!x && typeof x.id === 'string' && typeof x.en === 'string' && typeof x.fr === 'string')
  await db.transaction('rw', db.cards, db.meta, db.extra, async () => {
    await db.cards.clear()
    const keep = (await db.meta.toArray()).filter((m) => PRIVATE_KEYS.includes(m.key) && m.key !== 'ai')
    await db.meta.clear()
    await db.meta.bulkPut(keep)
    await db.extra.clear()
    await db.extra.bulkPut(extra)
    await db.cards.bulkPut(cards)
    await db.meta.bulkPut(meta)
    for (const k of ['placed', ...LANGS.filter((l) => l !== 'en').map((l) => `placed:${l}`)]) {
      const lang = k.split(':')[1] as Lang | undefined
      if (meta.some((m) => m.key === (lang ? `level:${lang}` : 'level')) || !lang) await db.meta.put({ key: k, value: true })
    }
  })
}
