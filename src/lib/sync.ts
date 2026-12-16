import type { Card } from 'ts-fsrs'
import { getAccount } from './account'
import { api, ApiError } from './api'
import { db, type ExtraRow, type SnapRow } from './db'

/** Réglages synchronisés. `lang` (langue affichée en ce moment) reste propre à chaque appareil. */
export const SYNC_KEY = /^(level|history|placed|cefr)(:[a-z]{2,8})?$|^(rate|stamps|langs|theme)$/

export type SyncResult = { ok: true } | { ok: false; reason: 'offline' | 'unauthorized' | 'no-account' | 'error' }

type CardOut = { id: string; data: unknown; updatedAt: number }
type KvOut = { key: string; value: unknown; updatedAt: number }
type XpOut = { id: string; at: number; amount: number; lang: string; weekly: boolean }
type Reply = { cursor: number; cards: CardOut[]; kv: KvOut[]; xpTotal: number; xpWeek: number }

const CHUNK = { cards: 150, kv: 150, xp: 400 } // ~37 Ko pour 150 vraies cartes

/** Petit hachage de chaîne (cyrb53) : suffit à détecter qu'une valeur a changé. */
function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

const revive = (c: Card): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined })

async function metaNum(key: string): Promise<number> {
  const v = (await db.meta.get(key))?.value
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

async function unsentXp() {
  return db.xpLog.where('sent').equals(0).toArray()
}

/** Une progression antérieure aux comptes n'a pas de journal : un seul événement « import » (total oui, semaine non). */
async function ensureImportEvent(now: number): Promise<void> {
  const known = (await metaNum('xpSynced')) + (await unsentXp()).reduce((n, e) => n + e.amount, 0)
  const diff = (await metaNum('xp')) - known
  if (diff > 0) await db.xpLog.add({ id: `import-${crypto.randomUUID()}`, at: now, amount: diff, lang: 'en', weekly: false, sent: 0 })
}

type Pending = { cards: CardOut[]; kv: KvOut[]; xp: XpOut[]; snaps: SnapRow[] }

async function collect(now: number): Promise<Pending> {
  const snaps = new Map((await db.syncSnap.toArray()).map((r) => [r.key, r]))
  const out: Pending = { cards: [], kv: [], xp: [], snaps: [] }
  const changed = (key: string, h: string) => snaps.get(key)?.hash !== h

  for (const m of await db.meta.toArray()) {
    if (!SYNC_KEY.test(m.key)) continue
    const h = hash(JSON.stringify(m.value))
    if (changed(`k:${m.key}`, h)) {
      // Jamais synchronisé : on ignore l'âge réel du réglage → daté 0, donc il ne peut pas écraser une valeur déjà connue du serveur.
      const at = snaps.has(`k:${m.key}`) ? now : 0
      out.kv.push({ key: m.key, value: m.value, updatedAt: at })
      out.snaps.push({ key: `k:${m.key}`, hash: h, at })
    }
  }
  for (const row of await db.cards.toArray()) {
    const data = JSON.parse(JSON.stringify(row.card)) as { last_review?: string }
    const h = hash(JSON.stringify(data))
    if (changed(`c:${row.id}`, h)) {
      const at = data.last_review ? Date.parse(data.last_review) : now
      out.cards.push({ id: row.id, data, updatedAt: at })
      out.snaps.push({ key: `c:${row.id}`, hash: h, at })
    }
  }
  for (const e of await db.extra.toArray()) {
    const h = hash(JSON.stringify(e))
    if (changed(`e:${e.id}`, h)) {
      out.cards.push({ id: `extra:${e.id}`, data: e, updatedAt: now })
      out.snaps.push({ key: `e:${e.id}`, hash: h, at: now })
    }
  }
  out.xp = (await unsentXp()).map(({ id, at, amount, lang, weekly }) => ({ id, at, amount, lang, weekly }))
  return out
}

const union = (a: unknown, b: unknown): string[] => {
  const s = new Set<string>()
  for (const v of [a, b]) if (Array.isArray(v)) for (const x of v) if (typeof x === 'string') s.add(x)
  return [...s]
}

async function applyReply(res: Reply): Promise<void> {
  await db.transaction('rw', [db.meta, db.cards, db.extra, db.syncSnap], async () => {
    for (const r of res.kv) {
      if (!SYNC_KEY.test(r.key)) continue
      const local = (await db.meta.get(r.key))?.value
      if (r.key === 'stamps') {
        const merged = union(local, r.value)
        if (merged.length !== (Array.isArray(local) ? local.length : -1)) await db.meta.put({ key: 'stamps', value: merged })
        continue // le recalcul d'instantané se fera à la prochaine collecte : renvoie l'union
      }
      const snap = await db.syncSnap.get(`k:${r.key}`)
      if (!snap || r.updatedAt > snap.at) {
        await db.meta.put({ key: r.key, value: r.value })
        await db.syncSnap.put({ key: `k:${r.key}`, hash: hash(JSON.stringify(r.value)), at: r.updatedAt })
      }
    }
    for (const r of res.cards) {
      if (r.id.startsWith('extra:')) {
        const d = r.data as Partial<ExtraRow>
        if (typeof d?.id !== 'string' || typeof d.en !== 'string' || typeof d.fr !== 'string') continue
        const ts = (await db.syncSnap.get(`e:${d.id}`))?.at ?? 0
        if (r.updatedAt > ts) {
          await db.extra.put(d as ExtraRow)
          await db.syncSnap.put({ key: `e:${d.id}`, hash: hash(JSON.stringify(d)), at: r.updatedAt })
        }
        continue
      }
      const d = r.data as Card
      if (!d || typeof d !== 'object' || Number.isNaN(new Date(d.due).getTime())) continue
      const ts = (await db.syncSnap.get(`c:${r.id}`))?.at ?? 0
      if (r.updatedAt > ts) {
        const card = revive(d)
        await db.cards.put({ id: r.id, card, due: card.due.getTime() })
        await db.syncSnap.put({ key: `c:${r.id}`, hash: hash(JSON.stringify(JSON.parse(JSON.stringify(card)))), at: r.updatedAt })
      }
    }
  })
}

async function round(doFetch?: typeof fetch): Promise<void> {
  const now = Date.now()
  await ensureImportEvent(now)
  const p = await collect(now)
  let cards = p.cards, kv = p.kv, xp = p.xp
  const snaps = new Map(p.snaps.map((s) => [s.key, s]))
  do {
    const sendCards = cards.slice(0, CHUNK.cards), sendKv = kv.slice(0, CHUNK.kv), sendXp = xp.slice(0, CHUNK.xp)
    cards = cards.slice(CHUNK.cards); kv = kv.slice(CHUNK.kv); xp = xp.slice(CHUNK.xp)
    const cursor = await metaNum('syncCursor')
    const res = await api<Reply>('/api/sync', { method: 'POST', body: { cursor, cards: sendCards, kv: sendKv, xp: sendXp } }, doFetch)
    await db.transaction('rw', [db.meta, db.syncSnap, db.xpLog], async () => {
      for (const c of sendCards) {
        const key = c.id.startsWith('extra:') ? `e:${c.id.slice(6)}` : `c:${c.id}`
        await db.syncSnap.put(snaps.get(key)!)
      }
      for (const k of sendKv) await db.syncSnap.put(snaps.get(`k:${k.key}`)!)
      for (const e of sendXp) await db.xpLog.update(e.id, { sent: 1 })
      await db.meta.put({ key: 'syncCursor', value: res.cursor })
      await db.meta.put({ key: 'xpSynced', value: res.xpTotal })
      const left = (await db.xpLog.where('sent').equals(0).toArray()).reduce((n, e) => n + e.amount, 0)
      await db.meta.put({ key: 'xp', value: res.xpTotal + left })
    })
    await applyReply(res)
  } while (cards.length || kv.length || xp.length)
}

let inFlight: Promise<SyncResult> | null = null

/** Synchronise avec le compte. Ne perd jamais de données locales : hors ligne ou session expirée, tout reste en place. */
export function syncNow(doFetch?: typeof fetch): Promise<SyncResult> {
  inFlight ??= (async (): Promise<SyncResult> => {
    try {
      if (!(await getAccount())) return { ok: false, reason: 'no-account' }
      await round(doFetch)
      return { ok: true }
    } catch (e) {
      if (e instanceof ApiError) return { ok: false, reason: e.status === 0 ? 'offline' : e.status === 401 ? 'unauthorized' : 'error' }
      return { ok: false, reason: 'error' }
    } finally {
      inFlight = null
    }
  })()
  return inFlight
}

/** Synchro au lancement, au retour du réseau et quand l'appli revient au premier plan (au plus une fois / 15 s). */
export function startAutoSync(onResult?: (r: SyncResult) => void): () => void {
  let last = 0
  const run = () => {
    if (Date.now() - last < 15_000) return
    last = Date.now()
    void syncNow().then(onResult)
  }
  const onVisible = () => { if (document.visibilityState === 'visible') run() }
  run()
  window.addEventListener('online', run)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.removeEventListener('online', run)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
