import { body, normalizePseudo, requireAuth, type AuthUser } from './auth'
import { hashPassword, tempPassword } from './crypto'
import type { Env } from './db'
import { fail, HttpError, json } from './http'
import type { Ctx, Handler, Route } from './router'

const requireAdmin = (h: (req: Request, env: Env, ctx: Ctx, admin: AuthUser) => Promise<Response>): Handler =>
  requireAuth(async (req, env, ctx, user) => (user.isAdmin ? h(req, env, ctx, user) : fail(403, 'Réservé à l’administrateur.')))

const find = async (env: Env, raw: string) => {
  const lc = normalizePseudo(raw)
  const u = lc ? await env.DB.prepare('SELECT id, pseudo_lc FROM users WHERE pseudo_lc = ?').bind(lc).first<{ id: number; pseudo_lc: string }>() : null
  if (!u) throw new HttpError(404, 'Compte introuvable.')
  return u
}

const users = requireAdmin(async (_r, env) => {
  const rows = (await env.DB.prepare(
    `SELECT u.pseudo, u.ai_quota, u.disabled, u.created_at, COALESCE(SUM(x.amount), 0) AS xp
       FROM users u LEFT JOIN xp_events x ON x.user_id = u.id GROUP BY u.id ORDER BY u.id`,
  ).all<{ pseudo: string; ai_quota: number; disabled: number; created_at: number; xp: number }>()).results
  return json(200, { users: rows.map((r) => ({ pseudo: r.pseudo, aiQuota: r.ai_quota, disabled: r.disabled === 1, createdAt: r.created_at, xpTotal: r.xp })) })
})

const reset = requireAdmin(async (_r, env, { params }) => {
  const u = await find(env, params.pseudo)
  const temporary = tempPassword()
  const rec = await hashPassword(temporary)
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_iters = ? WHERE id = ?').bind(rec.hash, rec.salt, rec.iters, u.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    env.DB.prepare('DELETE FROM login_attempts WHERE key LIKE ?').bind(`${u.pseudo_lc}|%`),
  ])
  return json(200, { temporary })
})

const patch = requireAdmin(async (req, env, { params }, admin) => {
  const u = await find(env, params.pseudo)
  const b = await body(req)
  if (b.aiQuota !== undefined && !(Number.isInteger(b.aiQuota) && (b.aiQuota as number) >= 0 && (b.aiQuota as number) <= 1000)) throw new HttpError(400, 'Quota : entier de 0 à 1000.')
  if (b.disabled !== undefined && typeof b.disabled !== 'boolean') throw new HttpError(400, 'Valeur invalide.')
  if (b.disabled === true && u.id === admin.id) throw new HttpError(400, 'Tu ne peux pas désactiver ton propre compte.')
  const stmts = []
  if (b.aiQuota !== undefined) stmts.push(env.DB.prepare('UPDATE users SET ai_quota = ? WHERE id = ?').bind(b.aiQuota, u.id))
  if (b.disabled !== undefined) stmts.push(env.DB.prepare('UPDATE users SET disabled = ? WHERE id = ?').bind(b.disabled ? 1 : 0, u.id))
  if (stmts.length) await env.DB.batch(stmts)
  return new Response(null, { status: 204 })
})

export const adminRoutes: Route[] = [
  ['GET', '/api/admin/users', users],
  ['POST', '/api/admin/users/:pseudo/reset-password', reset],
  ['PATCH', '/api/admin/users/:pseudo', patch],
]
