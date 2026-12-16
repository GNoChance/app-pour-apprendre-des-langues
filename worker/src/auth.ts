import { hashPassword, newToken, sha256Hex, timingSafeEqual, verifyPassword, type PasswordRecord } from './crypto'
import type { Env } from './db'
import { fail, HttpError, json, readJson } from './http'
import type { Ctx, Handler, Route } from './router'

const DAY = 86_400_000
const SESSION_MS = 90 * DAY
const LOCK_WINDOW = 15 * 60_000
const LOCK_MAX = 5
export const AVATARS = Array.from({ length: 12 }, (_, i) => `a${String(i + 1).padStart(2, '0')}`)

export type AuthUser = {
  id: number
  pseudo: string
  avatar: string
  visible: boolean
  aiQuota: number
  isAdmin: boolean
  tokenHash: string
}

/** Pseudo normalisé (minuscules) ou null. La vérification se fait AVANT la mise en minuscules (le signe Kelvin deviendrait « k »). */
export function normalizePseudo(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const t = raw.trim()
  return /^[A-Za-z0-9_-]{3,20}$/.test(t) ? t.toLowerCase() : null
}

export const body = async (req: Request): Promise<Record<string, unknown>> => {
  const b = await readJson(req)
  if (typeof b !== 'object' || b === null || Array.isArray(b)) throw new HttpError(400, 'Requête invalide.')
  return b as Record<string, unknown>
}

const password = (v: unknown, label = 'Mot de passe'): string => {
  if (typeof v !== 'string' || v.length < 8 || v.length > 200) throw new HttpError(400, `${label} : 8 à 200 caractères.`)
  return v
}

type UserRow = {
  id: number; pseudo: string; pseudo_lc: string; pw_hash: string; pw_salt: string; pw_iters: number
  avatar: string; visible: number; ai_quota: number; disabled: number
}

const isAdmin = (env: Env, pseudoLc: string) => !!env.ADMIN_PSEUDO && pseudoLc === env.ADMIN_PSEUDO.trim().toLowerCase()

export const publicUser = (env: Env, r: Pick<UserRow, 'pseudo' | 'pseudo_lc' | 'avatar' | 'visible' | 'ai_quota'>) => ({
  pseudo: r.pseudo, avatar: r.avatar, visible: r.visible === 1, aiQuota: r.ai_quota, isAdmin: isAdmin(env, r.pseudo_lc),
})

async function startSession(env: Env, userId: number, device: unknown, now: number): Promise<string> {
  const token = newToken()
  const dev = typeof device === 'string' ? device.slice(0, 40) : ''
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, device, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, dev, now, now, now + SESSION_MS).run()
  return token
}

export async function authenticate(req: Request, env: Env, now: number): Promise<AuthUser | null> {
  const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') ?? '')
  if (!m) return null
  const tokenHash = await sha256Hex(m[1])
  const row = await env.DB.prepare(
    `SELECT u.id, u.pseudo, u.pseudo_lc, u.avatar, u.visible, u.ai_quota
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0`,
  ).bind(tokenHash, now).first<UserRow>()
  if (!row) return null
  await env.DB.prepare('UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?').bind(now, now + SESSION_MS, tokenHash).run()
  return { id: row.id, ...publicUser(env, row), tokenHash }
}

export const requireAuth =
  (h: (req: Request, env: Env, ctx: Ctx, user: AuthUser) => Promise<Response>): Handler =>
  async (req, env, ctx) => {
    const user = await authenticate(req, env, ctx.now)
    return user ? h(req, env, ctx, user) : fail(401, 'Connexion requise.')
  }

const byPseudo = (env: Env, lc: string) => env.DB.prepare('SELECT * FROM users WHERE pseudo_lc = ?').bind(lc).first<UserRow>()
let dummy: Promise<PasswordRecord> | null = null

const register: Handler = async (req, env, { now }) => {
  const b = await body(req)
  const lc = normalizePseudo(b.pseudo)
  if (!lc) throw new HttpError(400, 'Pseudo : 3 à 20 caractères (lettres sans accent, chiffres, _ ou -).')
  const pw = password(b.password)
  const invite = typeof b.invite === 'string' ? b.invite : ''
  // Les essais de code d'invitation sont limités comme les connexions (sinon on le devine par dictionnaire).
  const inviteKey = `invite|${req.headers.get('cf-connecting-ip') ?? 'local'}`
  await env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(now - LOCK_WINDOW).run()
  const tried = (await env.DB.prepare('SELECT at FROM login_attempts WHERE key = ? ORDER BY at').bind(inviteKey).all<{ at: number }>()).results
  if (tried.length >= LOCK_MAX) throw new HttpError(429, 'Trop d’essais. Réessaie dans quelques minutes.', { retryAfter: Math.max(1, Math.ceil((tried[0].at + LOCK_WINDOW - now) / 1000)) })
  // Comparaison de condensés : même durée quelle que soit la longueur du code saisi.
  const good = !!env.INVITE_CODE && timingSafeEqual(await sha256Hex(invite), await sha256Hex(env.INVITE_CODE))
  if (!good) {
    await env.DB.prepare('INSERT INTO login_attempts (key, at) VALUES (?, ?)').bind(inviteKey, now).run()
    throw new HttpError(403, "Code d'invitation incorrect.")
  }
  const rec = await hashPassword(pw)
  const display = (b.pseudo as string).trim()
  try {
    await env.DB.prepare('INSERT INTO users (pseudo, pseudo_lc, pw_hash, pw_salt, pw_iters, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(display, lc, rec.hash, rec.salt, rec.iters, now).run()
  } catch {
    throw new HttpError(409, 'Ce pseudo est déjà pris.')
  }
  const u = (await byPseudo(env, lc))!
  return json(201, { token: await startSession(env, u.id, b.device, now), user: publicUser(env, u) })
}

const login: Handler = async (req, env, { now }) => {
  const b = await body(req)
  const lc = normalizePseudo(b.pseudo) ?? 'invalide'
  const key = `${lc}|${req.headers.get('cf-connecting-ip') ?? 'local'}`
  await env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(now - LOCK_WINDOW).run()
  const recent = (await env.DB.prepare('SELECT at FROM login_attempts WHERE key = ? ORDER BY at').bind(key).all<{ at: number }>()).results
  if (recent.length >= LOCK_MAX) {
    const retryAfter = Math.max(1, Math.ceil((recent[0].at + LOCK_WINDOW - now) / 1000))
    throw new HttpError(429, 'Trop d’essais. Réessaie dans quelques minutes.', { retryAfter })
  }
  const u = normalizePseudo(b.pseudo) ? await byPseudo(env, lc) : null
  dummy ??= hashPassword('dummy-password')
  const rec: PasswordRecord = u ? { hash: u.pw_hash, salt: u.pw_salt, iters: u.pw_iters } : await dummy
  const ok = typeof b.password === 'string' && (await verifyPassword(b.password, rec)) && !!u
  if (!ok || !u) {
    await env.DB.prepare('INSERT INTO login_attempts (key, at) VALUES (?, ?)').bind(key, now).run()
    throw new HttpError(401, 'Pseudo ou mot de passe incorrect.')
  }
  if (u.disabled) throw new HttpError(403, 'Ce compte est désactivé.')
  return json(200, { token: await startSession(env, u.id, b.device, now), user: publicUser(env, u) })
}

const logout = requireAuth(async (_r, env, _c, user) => {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(user.tokenHash).run()
  return new Response(null, { status: 204 })
})

const me = requireAuth(async (_r, _e, _c, { id: _id, tokenHash: _t, ...user }) => json(200, { user }))

const patchMe = requireAuth(async (req, env, _c, user) => {
  const b = await body(req)
  if (b.avatar !== undefined && !AVATARS.includes(b.avatar as string)) throw new HttpError(400, 'Avatar inconnu.')
  if (b.visible !== undefined && typeof b.visible !== 'boolean') throw new HttpError(400, 'Valeur invalide.')
  await env.DB.prepare('UPDATE users SET avatar = ?, visible = ? WHERE id = ?')
    .bind((b.avatar as string | undefined) ?? user.avatar, (b.visible ?? user.visible) ? 1 : 0, user.id).run()
  const u = (await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first<UserRow>())!
  return json(200, { user: publicUser(env, u) })
})

async function checkPassword(env: Env, userId: number, pw: unknown): Promise<boolean> {
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<UserRow>()
  return !!u && typeof pw === 'string' && verifyPassword(pw, { hash: u.pw_hash, salt: u.pw_salt, iters: u.pw_iters })
}

const changePassword = requireAuth(async (req, env, _c, user) => {
  const b = await body(req)
  const next = password(b.next, 'Nouveau mot de passe')
  if (!(await checkPassword(env, user.id, b.current))) throw new HttpError(403, 'Mot de passe actuel incorrect.')
  const rec = await hashPassword(next)
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_iters = ? WHERE id = ?').bind(rec.hash, rec.salt, rec.iters, user.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, user.tokenHash),
  ])
  return new Response(null, { status: 204 })
})

const deleteMe = requireAuth(async (req, env, _c, user) => {
  const b = await body(req)
  if (user.isAdmin) throw new HttpError(400, 'Le compte administrateur ne peut pas être supprimé (le rôle suit le pseudo).')
  if (!(await checkPassword(env, user.id, b.password))) throw new HttpError(403, 'Mot de passe incorrect.')
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run() // les clés étrangères en cascade font le reste
  return new Response(null, { status: 204 })
})

export const authRoutes: Route[] = [
  ['POST', '/api/register', register],
  ['POST', '/api/login', login],
  ['POST', '/api/logout', logout],
  ['GET', '/api/me', me],
  ['PATCH', '/api/me', patchMe],
  ['DELETE', '/api/me', deleteMe],
  ['POST', '/api/password', changePassword],
]
