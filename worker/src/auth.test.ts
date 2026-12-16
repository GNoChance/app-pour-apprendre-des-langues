import { describe, expect, it } from 'vitest'
import { normalizePseudo } from './auth'
import { call, makeEnv, signup } from './test-helpers'

const reg = (env = makeEnv(), pseudo = 'ana', extra: Record<string, unknown> = {}) =>
  call(env, 'POST', '/api/register', { pseudo, password: 'password1', invite: 'abc', ...extra })

describe('pseudo', () => {
  it('normalise (trim + minuscules) et refuse les pièges', () => {
    expect(normalizePseudo('Kevin ')).toBe('kevin')
    expect(normalizePseudo('KEVIN')).toBe('kevin')
    for (const bad of ['kevın', 'ké', 'a b', 'ab', 'x'.repeat(21), '\u212Aelvin', '', 42, null]) expect(normalizePseudo(bad)).toBeNull()
  })
})

describe('inscription', () => {
  it('crée le compte, renvoie un jeton et un user sans secret', async () => {
    const r = await reg()
    expect(r.status).toBe(201)
    expect(r.body.token).toMatch(/^[0-9a-f]{64}$/)
    expect(r.body.user).toEqual({ pseudo: 'ana', avatar: 'a01', visible: true, aiQuota: 10, isAdmin: false })
  })
  it('mauvais code d’invitation → 403', async () => {
    expect((await reg(makeEnv(), 'ana', { invite: 'nope' })).status).toBe(403)
  })
  it('code d’invitation non configuré → 403 même avec une chaîne vide', async () => {
    expect((await reg(makeEnv({ INVITE_CODE: '' }), 'ana', { invite: '' })).status).toBe(403)
  })
  it('pseudo en double (casse ignorée) → 409', async () => {
    const env = makeEnv()
    await reg(env, 'kevin')
    expect((await reg(env, 'Kevin')).status).toBe(409)
  })
  it('pseudos refusés → 400', async () => {
    const env = makeEnv()
    for (const p of ['kevın', 'ké', 'a b', 'ab', 'x'.repeat(21)]) expect((await reg(env, p)).status).toBe(400)
  })
  it('mot de passe trop court ou trop long → 400', async () => {
    const env = makeEnv()
    expect((await reg(env, 'ana', { password: 'short' })).status).toBe(400)
    expect((await reg(env, 'ana', { password: 'x'.repeat(201) })).status).toBe(400)
  })
  it('isAdmin vrai seulement pour ADMIN_PSEUDO', async () => {
    const env = makeEnv()
    expect((await reg(env, 'Kevin')).body.user.isAdmin).toBe(true)
  })
})

describe('code d’invitation', () => {
  it('5 mauvais codes depuis la même IP → 429, même le bon code est refusé ; une autre IP passe ; un bon code ne compte pas', async () => {
    const env = makeEnv()
    const go = (pseudo: string, invite: string, ip: string) => call(env, 'POST', '/api/register', { pseudo, password: 'password1', invite }, undefined, { ip })
    expect((await go('ok-one', 'abc', '5.5.5.5')).status).toBe(201)
    for (let i = 0; i < 5; i++) expect((await go(`bad-${i}`, `faux-${i}`, '5.5.5.5')).status).toBe(403)
    expect((await go('late-one', 'abc', '5.5.5.5')).status).toBe(429)
    expect((await go('other-ip', 'abc', '6.6.6.6')).status).toBe(201)
  })
  it('un code de longueur différente est refusé comme un autre (comparaison de condensés)', async () => {
    const env = makeEnv()
    expect((await call(env, 'POST', '/api/register', { pseudo: 'ana', password: 'password1', invite: 'a' }, undefined)).status).toBe(403)
  })
})

describe('compte administrateur', () => {
  it('ne peut pas supprimer son propre compte (le rôle suit le pseudo) ; un autre compte le peut', async () => {
    const env = makeEnv(); const admin = await signup(env, 'kevin'); const ana = await signup(env, 'ana')
    expect((await call(env, 'DELETE', '/api/me', { password: 'password1' }, admin)).status).toBe(400)
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE pseudo_lc = 'kevin'").first<{ n: number }>())!.n).toBe(1)
    expect((await call(env, 'DELETE', '/api/me', { password: 'password1' }, ana)).status).toBe(204)
  })
})

describe('connexion', () => {
  it('bon mot de passe → jeton', async () => {
    const env = makeEnv(); await signup(env, 'ana')
    const r = await call(env, 'POST', '/api/login', { pseudo: 'ANA', password: 'password1' })
    expect(r.status).toBe(200)
    expect(r.body.token).toMatch(/^[0-9a-f]{64}$/)
  })
  it('pseudo inconnu et mauvais mot de passe : même statut et même corps', async () => {
    const env = makeEnv(); await signup(env, 'ana')
    const a = await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'badbadbad' })
    const b = await call(env, 'POST', '/api/login', { pseudo: 'inconnu', password: 'badbadbad' })
    expect(a.status).toBe(401); expect(b.status).toBe(401)
    expect(a.text).toBe(b.text)
  })
  it('5 échecs → 429 avec retryAfter, même le bon mot de passe est refusé, puis ça repasse après 15 min', async () => {
    const env = makeEnv(); await signup(env, 'ana')
    const t0 = 1_800_000_000_000
    for (let i = 0; i < 5; i++) await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'badbadbad' }, undefined, { now: t0 + i })
    const locked = await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' }, undefined, { now: t0 + 1000 })
    expect(locked.status).toBe(429)
    expect(locked.body.retryAfter).toBeGreaterThan(0)
    const later = await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' }, undefined, { now: t0 + 16 * 60_000 })
    expect(later.status).toBe(200)
  })
  it('le blocage est propre à (pseudo, IP)', async () => {
    const env = makeEnv(); await signup(env, 'ana')
    for (let i = 0; i < 5; i++) await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'badbadbad' }, undefined, { ip: '9.9.9.9' })
    expect((await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' }, undefined, { ip: '2.2.2.2' })).status).toBe(200)
  })
  it('compte désactivé → 403', async () => {
    const env = makeEnv(); await signup(env, 'ana')
    await env.DB.prepare("UPDATE users SET disabled = 1").run()
    expect((await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })).status).toBe(403)
  })
})

describe('sessions', () => {
  it('sans jeton → 401 ; jeton bidon → 401', async () => {
    const env = makeEnv()
    expect((await call(env, 'GET', '/api/me')).status).toBe(401)
    expect((await call(env, 'GET', '/api/me', undefined, 'f'.repeat(64))).status).toBe(401)
  })
  it('jeton valide → /api/me', async () => {
    const env = makeEnv(); const t = await signup(env, 'ana')
    const r = await call(env, 'GET', '/api/me', undefined, t)
    expect(r.status).toBe(200); expect(r.body.user.pseudo).toBe('ana')
  })
  it('expire après 90 jours, et chaque usage prolonge', async () => {
    const env = makeEnv(); const t0 = 1_800_000_000_000; const day = 86_400_000
    const t = await signup(env, 'ana', 'password1', t0)
    expect((await call(env, 'GET', '/api/me', undefined, t, { now: t0 + 60 * day })).status).toBe(200)
    expect((await call(env, 'GET', '/api/me', undefined, t, { now: t0 + 140 * day })).status).toBe(200) // prolongé à J+60
    expect((await call(env, 'GET', '/api/me', undefined, t, { now: t0 + 140 * day + 91 * day })).status).toBe(401)
  })
  it('logout révoque seulement la session courante', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const b = (await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })).body.token
    expect((await call(env, 'POST', '/api/logout', undefined, a)).status).toBe(204)
    expect((await call(env, 'GET', '/api/me', undefined, a)).status).toBe(401)
    expect((await call(env, 'GET', '/api/me', undefined, b)).status).toBe(200)
  })
  it('une session d’un compte désactivé → 401', async () => {
    const env = makeEnv(); const t = await signup(env, 'ana')
    await env.DB.prepare('UPDATE users SET disabled = 1').run()
    expect((await call(env, 'GET', '/api/me', undefined, t)).status).toBe(401)
  })
})

describe('fuites', () => {
  it('aucune réponse ne contient de hash, sel ou jeton hashé ; la base ne garde que le sha256 du jeton', async () => {
    const env = makeEnv()
    const r1 = await reg(env, 'ana')
    const token = r1.body.token as string
    const r2 = await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })
    const r3 = await call(env, 'GET', '/api/me', undefined, token)
    const row = await env.DB.prepare('SELECT pw_hash, pw_salt FROM users').first<{ pw_hash: string; pw_salt: string }>()
    const sess = await env.DB.prepare('SELECT token_hash FROM sessions').all<{ token_hash: string }>()
    for (const r of [r1, r2, r3]) {
      expect(r.text).not.toContain(row!.pw_hash)
      expect(r.text).not.toContain(row!.pw_salt)
      for (const s of sess.results) expect(r.text).not.toContain(s.token_hash)
      expect(r.text).not.toMatch(/pw_hash|pw_salt|token_hash/)
    }
    expect(sess.results.map((s) => s.token_hash)).not.toContain(token)
  })
})

describe('profil, mot de passe, suppression', () => {
  it('PATCH avatar valide / invalide, visible', async () => {
    const env = makeEnv(); const t = await signup(env, 'ana')
    expect((await call(env, 'PATCH', '/api/me', { avatar: 'zz' }, t)).status).toBe(400)
    const r = await call(env, 'PATCH', '/api/me', { avatar: 'a07', visible: false }, t)
    expect(r.body.user).toMatchObject({ avatar: 'a07', visible: false })
  })
  it('changer le mot de passe révoque les AUTRES sessions, pas la courante', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const b = (await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })).body.token
    expect((await call(env, 'POST', '/api/password', { current: 'password1', next: 'newpassword2' }, a)).status).toBe(204)
    expect((await call(env, 'GET', '/api/me', undefined, a)).status).toBe(200)
    expect((await call(env, 'GET', '/api/me', undefined, b)).status).toBe(401)
    expect((await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'newpassword2' })).status).toBe(200)
  })
  it('mauvais mot de passe actuel → 403', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    expect((await call(env, 'POST', '/api/password', { current: 'nope-nope', next: 'newpassword2' }, a)).status).toBe(403)
  })
  it('suppression : efface tout le compte avec le bon mot de passe, sinon 403 et rien d’effacé', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    await env.DB.prepare("INSERT INTO cards (user_id, id, data, updated_at, server_at) VALUES (1, 'c', '{}', 0, 0)").run()
    await env.DB.prepare("INSERT INTO kv (user_id, key, value, updated_at, server_at) VALUES (1, 'rate', '1', 0, 0)").run()
    await env.DB.prepare("INSERT INTO xp_events (user_id, id, at, amount) VALUES (1, 'e', 0, 5)").run()
    await env.DB.prepare("INSERT INTO ai_usage (user_id, day, count) VALUES (1, '2026-01-01', 2)").run()
    expect((await call(env, 'DELETE', '/api/me', { password: 'wrong-pass' }, a)).status).toBe(403)
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM cards').first<{ n: number }>())!.n).toBe(1)
    expect((await call(env, 'DELETE', '/api/me', { password: 'password1' }, a)).status).toBe(204)
    for (const t of ['users', 'sessions', 'cards', 'kv', 'xp_events', 'ai_usage']) {
      expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())!.n).toBe(0)
    }
  })
})
