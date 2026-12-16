import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from './api'
import { db } from './db'

beforeEach(async () => { await db.meta.clear(); await db.cards.clear() })
const reply = (status: number, body?: unknown) => vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }))

describe('client d’API', () => {
  it('envoie Authorization: Bearer quand on est connecté', async () => {
    await db.meta.put({ key: 'account', value: { token: 'tok', pseudo: 'ana' } })
    const f = reply(200, { ok: 1 })
    await api('/api/me', {}, f as unknown as typeof fetch)
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({ authorization: 'Bearer tok' })
  })
  it('sans compte : pas d’en-tête Authorization', async () => {
    const f = reply(200, {})
    await api('/api/x', { method: 'POST', body: { a: 1 } }, f as unknown as typeof fetch)
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(init.headers).not.toHaveProperty('authorization')
    expect(init.body).toBe('{"a":1}')
  })
  it('401 efface le jeton mais garde cartes et réglages', async () => {
    await db.meta.put({ key: 'account', value: { token: 'tok', pseudo: 'ana' } })
    await db.meta.put({ key: 'xp', value: 40 })
    await db.cards.put({ id: 'c', card: {} as never, due: 1 })
    await expect(api('/api/me', {}, reply(401, { error: 'Connexion requise.' }) as unknown as typeof fetch)).rejects.toMatchObject({ status: 401 })
    expect(await db.meta.get('account')).toBeUndefined()
    expect((await db.meta.get('xp'))?.value).toBe(40)
    expect(await db.cards.count()).toBe(1)
  })
  it('401 sans session (mauvais mot de passe) n’efface rien', async () => {
    await expect(api('/api/login', { method: 'POST', body: {} }, reply(401, { error: 'Pseudo ou mot de passe incorrect.' }) as unknown as typeof fetch)).rejects.toThrow('Pseudo ou mot de passe')
  })
  it('erreur réseau → ApiError(0)', async () => {
    const f = vi.fn(async () => { throw new TypeError('offline') })
    const e: any = await api('/api/me', {}, f as unknown as typeof fetch).catch((x) => x)
    expect(e).toBeInstanceOf(ApiError); expect(e.status).toBe(0)
  })
  it('429 expose retryAfter ; 204 renvoie undefined', async () => {
    const e: any = await api('/api/login', {}, reply(429, { error: 'Trop d’essais.', retryAfter: 120 }) as unknown as typeof fetch).catch((x) => x)
    expect(e.retryAfter).toBe(120)
    expect(await api('/api/logout', { method: 'POST' }, reply(204) as unknown as typeof fetch)).toBeUndefined()
  })
})
