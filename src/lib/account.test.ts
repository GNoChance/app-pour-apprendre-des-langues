import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccount, isLoggedIn, login, logout, register } from './account'
import { db } from './db'

beforeEach(async () => { await db.meta.clear() })
const ok = (token = 't'.repeat(64)) =>
  vi.fn(async () => new Response(JSON.stringify({ token, user: { pseudo: 'ana', avatar: 'a01', visible: true, aiQuota: 10, isAdmin: false } }), { status: 200 })) as unknown as typeof fetch

describe('compte local', () => {
  it('register et login stockent le jeton', async () => {
    expect(await isLoggedIn()).toBe(false)
    await register('ana', 'password1', 'abc', ok('a'.repeat(64)))
    expect(await getAccount()).toEqual({ token: 'a'.repeat(64), pseudo: 'ana' })
    await login('ana', 'password1', ok('b'.repeat(64)))
    expect((await getAccount())!.token).toBe('b'.repeat(64))
  })
  it('logout efface le jeton même si l’API échoue, et garde les données', async () => {
    await login('ana', 'password1', ok())
    await db.meta.put({ key: 'xp', value: 12 })
    await logout(vi.fn(async () => { throw new Error('offline') }) as unknown as typeof fetch)
    expect(await getAccount()).toBeNull()
    expect((await db.meta.get('xp'))?.value).toBe(12)
  })
})
