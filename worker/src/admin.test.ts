import { describe, expect, it } from 'vitest'
import { call, makeEnv, signup } from './test-helpers'

async function setup() {
  const env = makeEnv()
  const admin = await signup(env, 'kevin'); const ana = await signup(env, 'ana')
  return { env, admin, ana }
}

describe('administration', () => {
  it('un non-admin → 403 sur chaque route', async () => {
    const { env, ana } = await setup()
    expect((await call(env, 'GET', '/api/admin/users', undefined, ana)).status).toBe(403)
    expect((await call(env, 'POST', '/api/admin/users/ana/reset-password', undefined, ana)).status).toBe(403)
    expect((await call(env, 'PATCH', '/api/admin/users/ana', { aiQuota: 99 }, ana)).status).toBe(403)
    expect((await call(env, 'GET', '/api/admin/users')).status).toBe(401)
  })
  it('liste les comptes sans secret, avec xpTotal', async () => {
    const { env, admin, ana } = await setup()
    await call(env, 'POST', '/api/sync', { cursor: 0, cards: [], kv: [], xp: [{ id: 'e', at: Date.now(), amount: 25, lang: 'en' }] }, ana)
    const r = await call(env, 'GET', '/api/admin/users', undefined, admin)
    expect(r.status).toBe(200)
    expect(r.body.users.map((u: any) => u.pseudo)).toEqual(['kevin', 'ana'])
    expect(r.body.users.find((u: any) => u.pseudo === 'ana')).toMatchObject({ aiQuota: 10, disabled: false, xpTotal: 25 })
    expect(r.text).not.toMatch(/pw_hash|pw_salt|token_hash/)
  })
  it('reset : mot de passe provisoire, ancien refusé, provisoire accepté, toutes les sessions révoquées', async () => {
    const { env, admin, ana } = await setup()
    const r = await call(env, 'POST', '/api/admin/users/ana/reset-password', undefined, admin)
    expect(r.status).toBe(200)
    expect(r.body.temporary).toHaveLength(12)
    expect((await call(env, 'GET', '/api/me', undefined, ana)).status).toBe(401)
    expect((await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })).status).toBe(401)
    expect((await call(env, 'POST', '/api/login', { pseudo: 'ana', password: r.body.temporary })).status).toBe(200)
  })
  it('aiQuota modifié (0..1000, sinon 400)', async () => {
    const { env, admin } = await setup()
    expect((await call(env, 'PATCH', '/api/admin/users/ana', { aiQuota: 25 }, admin)).status).toBe(204)
    expect((await call(env, 'GET', '/api/admin/users', undefined, admin)).body.users.find((u: any) => u.pseudo === 'ana').aiQuota).toBe(25)
    for (const bad of [-1, 1001, 1.5, 'x']) expect((await call(env, 'PATCH', '/api/admin/users/ana', { aiQuota: bad }, admin)).status).toBe(400)
  })
  it('désactiver est réversible : connexion 403 et sessions 401, puis rétabli', async () => {
    const { env, admin, ana } = await setup()
    await call(env, 'PATCH', '/api/admin/users/ana', { disabled: true }, admin)
    expect((await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })).status).toBe(403)
    expect((await call(env, 'GET', '/api/me', undefined, ana)).status).toBe(401)
    await call(env, 'PATCH', '/api/admin/users/ana', { disabled: false }, admin)
    expect((await call(env, 'GET', '/api/me', undefined, ana)).status).toBe(200)
  })
  it('pseudo inconnu → 404 ; l’admin ne peut pas se désactiver', async () => {
    const { env, admin } = await setup()
    expect((await call(env, 'PATCH', '/api/admin/users/personne', { aiQuota: 5 }, admin)).status).toBe(404)
    expect((await call(env, 'POST', '/api/admin/users/personne/reset-password', undefined, admin)).status).toBe(404)
    expect((await call(env, 'PATCH', '/api/admin/users/kevin', { disabled: true }, admin)).status).toBe(400)
  })
})
