import { requireAuth } from './auth'
import type { Db } from './db'
import { HttpError, json, readJson } from './http'
import type { Route } from './router'
import { parisWeekStart } from './time'

const MAX_CARDS = 500
const MAX_KV = 200
const MAX_XP = 500
const MAX_JSON = 20_000
const MAX_BODY = 512_000 // 400 vraies cartes ≈ 100 Ko
const IN_CHUNK = 90 // D1 : 100 paramètres liés au plus par requête
const KV_KEY = /^(level|history|placed|cefr)(:[a-z]{2,8})?$|^(lang|rate|stamps|langs|theme)$/

type CardIn = { id: string; data: unknown; updatedAt: number }
type KvIn = { key: string; value: unknown; updatedAt: number }
type XpIn = { id: string; at: number; amount: number; lang: string; weekly: boolean }

const bad = () => new HttpError(400, 'Données de synchro invalides.')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : (() => { throw bad() })())
const jsonStr = (v: unknown): string => {
  const s = JSON.stringify(v)
  if (s === undefined || s.length > MAX_JSON) throw bad()
  return s
}
const list = (v: unknown, max: number): unknown[] => {
  if (!Array.isArray(v) || v.length > max) throw bad()
  return v
}
const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : (() => { throw bad() })())

function parse(b: Record<string, unknown>, now: number) {
  const cursor = num(b.cursor ?? 0)
  const cards: CardIn[] = list(b.cards ?? [], MAX_CARDS).map((x) => {
    const c = rec(x)
    if (typeof c.id !== 'string' || !c.id || c.id.length > 100) throw bad()
    jsonStr(c.data)
    return { id: c.id, data: c.data, updatedAt: num(c.updatedAt) }
  })
  const kv: KvIn[] = list(b.kv ?? [], MAX_KV).map((x) => {
    const k = rec(x)
    if (typeof k.key !== 'string' || k.key.length > 40) throw bad()
    jsonStr(k.value)
    return { key: k.key, value: k.value, updatedAt: num(k.updatedAt) }
  }).filter((k) => KV_KEY.test(k.key))
  const xp: XpIn[] = list(b.xp ?? [], MAX_XP).map((x) => {
    const e = rec(x)
    const amount = num(e.amount)
    if (typeof e.id !== 'string' || !e.id || e.id.length > 64) throw bad()
    if (!Number.isInteger(amount) || amount < -1000 || amount > 100_000) throw bad()
    if (typeof e.lang !== 'string' || !/^[a-z]{2,8}$/.test(e.lang)) throw bad()
    return { id: e.id, at: Math.min(num(e.at), now), amount, lang: e.lang, weekly: e.weekly !== false }
  })
  return { cursor, cards, kv, xp }
}

const union = (a: unknown, b: unknown): string[] => {
  const out = new Set<string>()
  for (const v of [a, b]) if (Array.isArray(v)) for (const s of v) if (typeof s === 'string') out.add(s)
  return [...out]
}

type CardRow = { id: string; data: string; updated_at: number; server_at: number }
type KvRow = { key: string; value: string; updated_at: number; server_at: number }

/** Lit les lignes existantes par paquets (`IN (…)`) : peu de requêtes D1 quel que soit le lot (limite : 50 par appel en offre gratuite). */
async function existing<T extends { server_at: number }>(db: Db, table: 'cards' | 'kv', col: 'id' | 'key', cols: string, userId: number, keys: string[]): Promise<Map<string, T>> {
  const out = new Map<string, T>()
  const uniq = [...new Set(keys)]
  for (let i = 0; i < uniq.length; i += IN_CHUNK) {
    const part = uniq.slice(i, i + IN_CHUNK)
    const rows = (await db.prepare(`SELECT ${col} AS k, ${cols}, server_at FROM ${table} WHERE user_id = ? AND ${col} IN (${part.map(() => '?').join(',')})`)
      .bind(userId, ...part).all<T & { k: string }>()).results
    for (const r of rows) out.set(r.k, r)
  }
  return out
}

const sync = requireAuth(async (req, env, { now }, user) => {
  const raw = await readJson(req, MAX_BODY)
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw bad()
  const input = parse(raw as Record<string, unknown>, now)
  const db = env.DB

  // 1) ce que ce compte a reçu d'ailleurs depuis le curseur (lu AVANT d'écrire, donc sans nos propres envois)
  const pulledCards = (await db.prepare('SELECT id, data, updated_at, server_at FROM cards WHERE user_id = ? AND server_at > ? ORDER BY server_at')
    .bind(user.id, input.cursor).all<CardRow>()).results
  const pulledKv = (await db.prepare('SELECT key, value, updated_at, server_at FROM kv WHERE user_id = ? AND server_at > ? ORDER BY server_at')
    .bind(user.id, input.cursor).all<KvRow>()).results
  const pulledMax = Math.max(0, ...pulledCards.map((r) => r.server_at), ...pulledKv.map((r) => r.server_at))

  // 2) écriture : « date serveur » strictement croissante pour ce compte
  const maxRow = await db.prepare(
    'SELECT MAX(m) AS m FROM (SELECT MAX(server_at) AS m FROM cards WHERE user_id = ?1 UNION ALL SELECT MAX(server_at) FROM kv WHERE user_id = ?1)',
  ).bind(user.id).first<{ m: number | null }>()
  const at = Math.max(now, (maxRow?.m ?? 0) + 1)

  const oldCards = await existing<CardRow>(db, 'cards', 'id', 'data, updated_at', user.id, input.cards.map((c) => c.id))
  const oldKv = await existing<KvRow>(db, 'kv', 'key', 'value, updated_at', user.id, input.kv.map((k) => k.key))
  const stmts = []
  const winners: { cards: CardRow[]; kv: KvRow[] } = { cards: [], kv: [] }

  for (const c of input.cards) {
    const old = oldCards.get(c.id)
    if (old && c.updatedAt <= old.updated_at) {
      winners.cards.push({ ...old, id: c.id, server_at: 0 }) // refusé : la ligne gagnante revient
      continue
    }
    const data = JSON.stringify(c.data)
    oldCards.set(c.id, { id: c.id, data, updated_at: c.updatedAt, server_at: at })
    stmts.push(db.prepare(
      'INSERT INTO cards (user_id, id, data, updated_at, server_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, server_at = excluded.server_at',
    ).bind(user.id, c.id, data, c.updatedAt, at))
  }
  for (const k of input.kv) {
    const old = oldKv.get(k.key)
    let value = k.value
    let updatedAt = k.updatedAt
    if (k.key === 'stamps') {
      const merged = union(old ? JSON.parse(old.value) : [], k.value)
      if (old && merged.length === (JSON.parse(old.value) as unknown[]).length) continue
      value = merged
      updatedAt = Math.max(k.updatedAt, old?.updated_at ?? 0)
    } else if (old && k.updatedAt <= old.updated_at) {
      winners.kv.push({ ...old, key: k.key, server_at: 0 })
      continue
    }
    const v = JSON.stringify(value)
    oldKv.set(k.key, { key: k.key, value: v, updated_at: updatedAt, server_at: at })
    stmts.push(db.prepare(
      'INSERT INTO kv (user_id, key, value, updated_at, server_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, server_at = excluded.server_at',
    ).bind(user.id, k.key, v, updatedAt, at))
  }
  for (const e of input.xp) {
    stmts.push(db.prepare('INSERT OR IGNORE INTO xp_events (user_id, id, at, amount, lang, weekly) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(user.id, e.id, e.at, e.amount, e.lang, e.weekly ? 1 : 0))
  }
  for (let i = 0; i < stmts.length; i += 200) await db.batch(stmts.slice(i, i + 200))

  const totals = await db.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(CASE WHEN weekly = 1 AND at >= ? THEN amount ELSE 0 END), 0) AS week FROM xp_events WHERE user_id = ?',
  ).bind(parisWeekStart(now), user.id).first<{ total: number; week: number }>()

  // Les envois refusés (plus anciens que le serveur) renvoient la ligne gagnante : l'appareil converge même si son horloge avance mal.
  const seenCards = new Set(pulledCards.map((r) => r.id)), seenKv = new Set(pulledKv.map((r) => r.key))
  const outCards = [...pulledCards, ...winners.cards.filter((r) => !seenCards.has(r.id))]
  const outKv = [...pulledKv, ...winners.kv.filter((r) => !seenKv.has(r.key))]

  return json(200, {
    // Jamais au-delà de ce qui a été LU : un autre appareil peut écrire pendant ce traitement (nos propres lignes reviennent une fois, sans effet).
    cursor: Math.max(input.cursor, pulledMax),
    cards: outCards.map((r) => ({ id: r.id, data: JSON.parse(r.data), updatedAt: r.updated_at })),
    kv: outKv.map((r) => ({ key: r.key, value: JSON.parse(r.value), updatedAt: r.updated_at })),
    xpTotal: totals?.total ?? 0,
    xpWeek: totals?.week ?? 0,
  })
})

export const syncRoutes: Route[] = [['POST', '/api/sync', sync]]
