import { body, normalizePseudo, requireAuth } from './auth'
import type { Db } from './db'
import { fail, HttpError, json } from './http'
import type { Route } from './router'
import { parisDay, parisWeekStart } from './time'

const NOT_FOUND = () => fail(404, 'Introuvable.')
const noContent = () => new Response(null, { status: 204 })
const pair = (x: number, y: number): [number, number] => (x < y ? [x, y] : [y, x])

type Profile = {
  pseudo: string; avatar: string; xpTotal: number; xpWeek: number; activeDaysWeek: number
  langs: { lang: string; level: string; cefr: string; stamps: number; acquired: number }[]
}

/** Langue d'un identifiant de carte ou de tampon (sans préfixe = anglais). */
export function langOfId(id: string): string {
  let m = /^boss(?:-([a-z]{2,3}))?(?:-[abc][12])?$/.exec(id)
  if (m) return m[1] ?? 'en'
  if (/^ai-[^-]+$/.test(id)) return 'en' // ancien format sans langue
  m = /^ai-([a-z]{2,8})-/.exec(id)
  if (m) return m[1]
  m = /^([a-z]{2,3})-/.exec(id)
  return m ? m[1] : 'en'
}

async function buildProfile(db: Db, u: { id: number; pseudo: string; avatar: string }, now: number): Promise<Profile> {
  const weekStart = parisWeekStart(now)
  const totals = (await db.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(CASE WHEN weekly = 1 AND at >= ?1 THEN amount ELSE 0 END), 0) AS week FROM xp_events WHERE user_id = ?2',
  ).bind(weekStart, u.id).first<{ total: number; week: number }>())!
  const days = new Set(
    (await db.prepare('SELECT at FROM xp_events WHERE user_id = ? AND weekly = 1 AND amount > 0 AND at >= ?').bind(u.id, weekStart).all<{ at: number }>())
      .results.map((r) => parisDay(r.at)),
  )
  const kv = new Map((await db.prepare('SELECT key, value FROM kv WHERE user_id = ?').bind(u.id).all<{ key: string; value: string }>()).results.map((r) => [r.key, JSON.parse(r.value) as unknown]))
  const cards = (await db.prepare('SELECT id, data FROM cards WHERE user_id = ?').bind(u.id).all<{ id: string; data: string }>()).results

  const langs = new Map<string, { level: string; cefr: string; stamps: number; acquired: number; touched: boolean }>()
  const get = (l: string) => {
    if (!langs.has(l)) langs.set(l, { level: 'A0', cefr: 'A1', stamps: 0, acquired: 0, touched: false })
    return langs.get(l)!
  }
  for (const [key, value] of kv) {
    const m = /^level(?::([a-z]{2,8}))?$/.exec(key)
    if (m && typeof value === 'string') Object.assign(get(m[1] ?? 'en'), { level: value, touched: true })
    const c = /^cefr(?::([a-z]{2,8}))?$/.exec(key)
    if (c && typeof value === 'string' && /^[ABC][12]$/.test(value)) Object.assign(get(c[1] ?? 'en'), { cefr: value, touched: true })
  }
  const stamps = kv.get('stamps')
  if (Array.isArray(stamps)) for (const s of stamps) if (typeof s === 'string') { const l = get(langOfId(s)); l.stamps++; l.touched = true }
  for (const c of cards) {
    let d: { stability?: number; reps?: number; state?: number } = {}
    try { d = JSON.parse(c.data) } catch { /* carte illisible : ignorée */ }
    if ((d.stability ?? 0) >= 7 && (d.reps ?? 0) >= 2 && d.state === 2) { const l = get(langOfId(c.id)); l.acquired++; l.touched = true }
  }
  return {
    pseudo: u.pseudo, avatar: u.avatar, xpTotal: totals.total, xpWeek: totals.week, activeDaysWeek: days.size,
    langs: [...langs].filter(([, v]) => v.touched).sort(([a], [b]) => (a < b ? -1 : 1)).map(([lang, v]) => ({ lang, level: v.level, cefr: v.cefr, stamps: v.stamps, acquired: v.acquired })),
  }
}

const target = async (db: Db, raw: unknown) => {
  const lc = normalizePseudo(raw)
  return lc ? db.prepare('SELECT id, pseudo, avatar, visible FROM users WHERE pseudo_lc = ? AND disabled = 0').bind(lc).first<{ id: number; pseudo: string; avatar: string; visible: number }>() : null
}

const list = requireAuth(async (_r, env, _c, me) => {
  const rows = (await env.DB.prepare(
    `SELECT f.status, f.requester, u.pseudo, u.avatar FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.user_a = ?1 THEN f.user_b ELSE f.user_a END
      WHERE (f.user_a = ?1 OR f.user_b = ?1) AND u.disabled = 0 ORDER BY u.pseudo_lc`,
  ).bind(me.id).all<{ status: string; requester: number; pseudo: string; avatar: string }>()).results
  return json(200, {
    friends: rows.filter((r) => r.status === 'accepted').map((r) => ({ pseudo: r.pseudo, avatar: r.avatar })),
    incoming: rows.filter((r) => r.status === 'pending' && r.requester !== me.id).map((r) => ({ pseudo: r.pseudo, avatar: r.avatar })),
    outgoing: rows.filter((r) => r.status === 'pending' && r.requester === me.id).map((r) => ({ pseudo: r.pseudo })),
  })
})

const request = requireAuth(async (req, env, { now }, me) => {
  const other = await target(env.DB, (await body(req)).pseudo)
  if (!other || other.id === me.id) return noContent()
  const [a, b] = pair(me.id, other.id)
  const row = await env.DB.prepare('SELECT requester, status FROM friendships WHERE user_a = ? AND user_b = ?').bind(a, b).first<{ requester: number; status: string }>()
  if (!row) {
    await env.DB.prepare("INSERT INTO friendships (user_a, user_b, requester, status, created_at) VALUES (?, ?, ?, 'pending', ?)").bind(a, b, me.id, now).run()
  } else if (row.status === 'pending' && row.requester === other.id) {
    await env.DB.prepare("UPDATE friendships SET status = 'accepted' WHERE user_a = ? AND user_b = ?").bind(a, b).run()
  }
  return noContent()
})

const answer = (accept: boolean) => requireAuth(async (req, env, _c, me) => {
  const other = await target(env.DB, (await body(req)).pseudo)
  if (!other) return noContent()
  const [a, b] = pair(me.id, other.id)
  const sql = accept
    ? "UPDATE friendships SET status = 'accepted' WHERE user_a = ? AND user_b = ? AND status = 'pending' AND requester = ?"
    : "DELETE FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'pending' AND requester = ?"
  await env.DB.prepare(sql).bind(a, b, other.id).run()
  return noContent()
})

const remove = requireAuth(async (_r, env, { params }, me) => {
  const other = await target(env.DB, params.pseudo)
  if (other && other.id !== me.id) {
    const [a, b] = pair(me.id, other.id)
    await env.DB.prepare('DELETE FROM friendships WHERE user_a = ? AND user_b = ?').bind(a, b).run()
  }
  return noContent()
})

const friendProfile = requireAuth(async (_r, env, { params, now }, me) => {
  const other = await target(env.DB, params.pseudo)
  if (!other || other.id === me.id || !other.visible) return NOT_FOUND()
  const [a, b] = pair(me.id, other.id)
  const f = await env.DB.prepare("SELECT 1 AS ok FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'").bind(a, b).first()
  return f ? json(200, await buildProfile(env.DB, other, now)) : NOT_FOUND()
})

const stats = requireAuth(async (_r, env, { now }, me) => json(200, await buildProfile(env.DB, me, now)))

const leaderboard = requireAuth(async (_r, env, { url, now }, me) => {
  const scope = url.searchParams.get('scope')
  if (scope !== 'week' && scope !== 'total') throw new HttpError(400, 'Période inconnue.')
  const weekly = scope === 'week'
  const rows = (await env.DB.prepare(
    `SELECT u.id, u.pseudo, u.avatar, COALESCE(SUM(CASE WHEN ?2 = 0 OR (x.weekly = 1 AND x.at >= ?3) THEN x.amount ELSE 0 END), 0) AS xp
       FROM users u LEFT JOIN xp_events x ON x.user_id = u.id
      WHERE u.disabled = 0 AND (u.id = ?1 OR (u.visible = 1 AND EXISTS (
              SELECT 1 FROM friendships f WHERE f.status = 'accepted'
                 AND ((f.user_a = ?1 AND f.user_b = u.id) OR (f.user_b = ?1 AND f.user_a = u.id)))))
      GROUP BY u.id`,
  ).bind(me.id, weekly ? 1 : 0, parisWeekStart(now)).all<{ id: number; pseudo: string; avatar: string; xp: number }>()).results
  rows.sort((p, q) => q.xp - p.xp || (p.pseudo.toLowerCase() < q.pseudo.toLowerCase() ? -1 : 1))
  return json(200, { rows: rows.map((r) => ({ pseudo: r.pseudo, avatar: r.avatar, xp: r.xp, me: r.id === me.id })) })
})

export const friendRoutes: Route[] = [
  ['GET', '/api/friends', list],
  ['POST', '/api/friends/request', request],
  ['POST', '/api/friends/accept', answer(true)],
  ['POST', '/api/friends/decline', answer(false)],
  ['DELETE', '/api/friends/:pseudo', remove],
  ['GET', '/api/friends/:pseudo', friendProfile],
  ['GET', '/api/stats', stats],
  ['GET', '/api/leaderboard', leaderboard],
]
