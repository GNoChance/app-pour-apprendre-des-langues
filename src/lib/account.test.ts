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

import { changePassword, deleteAccount, fetchMe, updateProfile } from './account'
const calls = (reply: Response) => vi.fn(async (..._a: unknown[]) => reply)
describe('gestion du compte', () => {
  it('fetchMe lit /api/me', async () => {
    await db.meta.put({ key: 'account', value: { token: 't', pseudo: 'ana' } })
    const f = calls(new Response(JSON.stringify({ user: { pseudo: 'ana', avatar: 'a02', visible: true, aiQuota: 10, isAdmin: false } }), { status: 200 }))
    expect((await fetchMe(f as unknown as typeof fetch)).avatar).toBe('a02')
    expect(f.mock.calls[0][0]).toBe('/api/me')
  })
  it('updateProfile fait un PATCH avec le corps demandé', async () => {
    const f = calls(new Response(JSON.stringify({ user: { pseudo: 'ana', avatar: 'a05', visible: false, aiQuota: 10, isAdmin: false } }), { status: 200 }))
    await updateProfile({ avatar: 'a05', visible: false }, f as unknown as typeof fetch)
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.method).toBe('PATCH'); expect(init.body).toBe('{"avatar":"a05","visible":false}')
  })
  it('changePassword poste current/next', async () => {
    const f = calls(new Response(null, { status: 204 }))
    await changePassword('oldpassword', 'newpassword', f as unknown as typeof fetch)
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].body).toBe('{"current":"oldpassword","next":"newpassword"}')
  })
  it('deleteAccount efface aussi le jeton local, pas la progression', async () => {
    await db.meta.bulkPut([{ key: 'account', value: { token: 't', pseudo: 'ana' } }, { key: 'xp', value: 9 }])
    await deleteAccount('password1', calls(new Response(null, { status: 204 })) as unknown as typeof fetch)
    expect(await getAccount()).toBeNull()
    expect((await db.meta.get('xp'))?.value).toBe(9)
  })
  it('deleteAccount refusé (403) garde la session', async () => {
    await db.meta.put({ key: 'account', value: { token: 't', pseudo: 'ana' } })
    await expect(deleteAccount('mauvais-mot', calls(new Response(JSON.stringify({ error: 'Mot de passe incorrect.' }), { status: 403 })) as unknown as typeof fetch)).rejects.toThrow('incorrect')
    expect(await getAccount()).not.toBeNull()
  })
})
