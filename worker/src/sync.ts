import { body, requireAuth } from './auth'
import { HttpError, json } from './http'
import type { Route } from './router'
import { parisWeekStart } from './time'

const MAX_CARDS = 500
const MAX_KV = 200
const MAX_XP = 500
const MAX_JSON = 20_000
const KV_KEY = /^(level|history|placed)(:[a-z]{2,8})?$|^(lang|rate|stamps|langs|theme)$/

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

const sync = requireAuth(async (req, env, { now }, user) => {
  const input = parse(await body(req), now)
  const db = env.DB

  // 1) ce que ce compte a reçu d'ailleurs depuis le curseur (lu AVANT d'écrire, donc sans nos propres envois)
  const pulledCards = (await db.prepare('SELECT id, data, updated_at, server_at FROM cards WHERE user_id = ? AND server_at > ? ORDER BY server_at')
    .bind(user.id, input.cursor).all<{ id: string; data: string; updated_at: number; server_at: number }>()).results
  const pulledKv = (await db.prepare('SELECT key, value, updated_at, server_at FROM kv WHERE user_id = ? AND server_at > ? ORDER BY server_at')
    .bind(user.id, input.cursor).all<{ key: string; value: string; updated_at: number; server_at: number }>()).results

  // 2) écriture : nouvelle « date serveur » strictement croissante pour ce compte
  const maxRow = await db.prepare(
    'SELECT MAX(m) AS m FROM (SELECT MAX(server_at) AS m FROM cards WHERE user_id = ?1 UNION ALL SELECT MAX(server_at) FROM kv WHERE user_id = ?1)',
  ).bind(user.id).first<{ m: number | null }>()
  const at = Math.max(now, (maxRow?.m ?? 0) + 1)
  const stmts = []
  const rejected: { type: 'card' | 'kv'; id: string }[] = []
  let wrote = false

  for (const c of input.cards) {
    const old = await db.prepare('SELECT updated_at FROM cards WHERE user_id = ? AND id = ?').bind(user.id, c.id).first<{ updated_at: number }>()
    if (old && c.updatedAt <= old.updated_at) {
      rejected.push({ type: 'card', id: c.id })
      continue
    }
    stmts.push(db.prepare(
      'INSERT INTO cards (user_id, id, data, updated_at, server_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, server_at = excluded.server_at',
    ).bind(user.id, c.id, JSON.stringify(c.data), c.updatedAt, at))
    wrote = true
  }
  for (const k of input.kv) {
    const old = await db.prepare('SELECT value, updated_at FROM kv WHERE user_id = ? AND key = ?').bind(user.id, k.key).first<{ value: string; updated_at: number }>()
    let value = k.value
    let updatedAt = k.updatedAt
    if (k.key === 'stamps') {
      const merged = union(old ? JSON.parse(old.value) : [], k.value)
      if (old && merged.length === (JSON.parse(old.value) as unknown[]).length) continue
      value = merged
      updatedAt = Math.max(k.updatedAt, old?.updated_at ?? 0)
    } else if (old && k.updatedAt <= old.updated_at) {
      rejected.push({ type: 'kv', id: k.key })
      continue
    }
    stmts.push(db.prepare(
      'INSERT INTO kv (user_id, key, value, updated_at, server_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, server_at = excluded.server_at',
    ).bind(user.id, k.key, JSON.stringify(value), updatedAt, at))
    wrote = true
  }
  for (const e of input.xp) {
    stmts.push(db.prepare('INSERT OR IGNORE INTO xp_events (user_id, id, at, amount, lang, weekly) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(user.id, e.id, e.at, e.amount, e.lang, e.weekly ? 1 : 0))
  }
  if (stmts.length) await db.batch(stmts)

  const totals = await db.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(CASE WHEN weekly = 1 AND at >= ? THEN amount ELSE 0 END), 0) AS week FROM xp_events WHERE user_id = ?',
  ).bind(parisWeekStart(now), user.id).first<{ total: number; week: number }>()

  // Les envois refusés (plus anciens que le serveur) renvoient la ligne gagnante : l'appareil converge même si son horloge avance mal.
  const seen = new Set([...pulledCards.map((r) => `card:${r.id}`), ...pulledKv.map((r) => `kv:${r.key}`)])
  for (const r of rejected) {
    if (seen.has(`${r.type}:${r.id}`)) continue
    if (r.type === 'card') {
      const row = await db.prepare('SELECT id, data, updated_at, server_at FROM cards WHERE user_id = ? AND id = ?').bind(user.id, r.id).first<(typeof pulledCards)[number]>()
      if (row) pulledCards.push({ ...row, server_at: 0 })
    } else {
      const row = await db.prepare('SELECT key, value, updated_at, server_at FROM kv WHERE user_id = ? AND key = ?').bind(user.id, r.id).first<(typeof pulledKv)[number]>()
      if (row) pulledKv.push({ ...row, server_at: 0 })
    }
  }

  const pulledMax = Math.max(0, ...pulledCards.map((r) => r.server_at), ...pulledKv.map((r) => r.server_at))
  return json(200, {
    cursor: wrote ? at : Math.max(input.cursor, pulledMax),
    cards: pulledCards.map((r) => ({ id: r.id, data: JSON.parse(r.data), updatedAt: r.updated_at })),
    kv: pulledKv.map((r) => ({ key: r.key, value: JSON.parse(r.value), updatedAt: r.updated_at })),
    xpTotal: totals?.total ?? 0,
    xpWeek: totals?.week ?? 0,
  })
})

export const syncRoutes: Route[] = [['POST', '/api/sync', sync]]
