import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { adminPatch, adminReset, adminUsers, answerFriend, getFriendProfile, getFriends, getLeaderboard, getStats, removeFriend, requestFriend } from './social'

beforeEach(async () => { await db.meta.clear(); await db.meta.put({ key: 'account', value: { token: 'tok', pseudo: 'ana' } }) })
const fake = (status = 200, body: unknown = {}) => vi.fn(async (..._a: unknown[]) => new Response(status === 204 ? null : JSON.stringify(body), { status }))
const asFetch = (f: ReturnType<typeof fake>) => f as unknown as typeof fetch
const req = (f: ReturnType<typeof fake>) => { const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]; return { url, method: init.method, body: init.body } }

describe('social', () => {
  it('getStats / getFriends / getLeaderboard appellent les bonnes routes', async () => {
    let f = fake(200, { pseudo: 'ana' }); await getStats(asFetch(f)); expect(req(f)).toMatchObject({ url: '/api/stats', method: 'GET' })
    f = fake(200, { friends: [], incoming: [], outgoing: [] }); await getFriends(asFetch(f)); expect(req(f).url).toBe('/api/friends')
    f = fake(200, { rows: [] }); await getLeaderboard('week', asFetch(f)); expect(req(f).url).toBe('/api/leaderboard?scope=week')
  })
  it('requestFriend poste le pseudo ; answerFriend choisit accept/decline ; removeFriend supprime', async () => {
    let f = fake(204); await requestFriend('bob', asFetch(f)); expect(req(f)).toMatchObject({ url: '/api/friends/request', method: 'POST', body: '{"pseudo":"bob"}' })
    f = fake(204); await answerFriend('bob', true, asFetch(f)); expect(req(f).url).toBe('/api/friends/accept')
    f = fake(204); await answerFriend('bob', false, asFetch(f)); expect(req(f).url).toBe('/api/friends/decline')
    f = fake(204); await removeFriend('bob', asFetch(f)); expect(req(f)).toMatchObject({ url: '/api/friends/bob', method: 'DELETE' })
  })
  it('requestFriend ne distingue pas un pseudo inconnu d’un connu (204 dans les deux cas)', async () => {
    await expect(requestFriend('inconnu', asFetch(fake(204)))).resolves.toBeUndefined()
    await expect(requestFriend('bob', asFetch(fake(204)))).resolves.toBeUndefined()
  })
  it('getFriendProfile encode le pseudo', async () => {
    const f = fake(200, { pseudo: 'a-b' }); await getFriendProfile('a-b', asFetch(f)); expect(req(f).url).toBe('/api/friends/a-b')
  })
  it('routes admin', async () => {
    let f = fake(200, { users: [] }); await adminUsers(asFetch(f)); expect(req(f).url).toBe('/api/admin/users')
    f = fake(200, { temporary: 'abc' }); expect(await adminReset('bob', asFetch(f))).toBe('abc'); expect(req(f)).toMatchObject({ url: '/api/admin/users/bob/reset-password', method: 'POST' })
    f = fake(204); await adminPatch('bob', { aiQuota: 5, disabled: false }, asFetch(f)); expect(req(f)).toMatchObject({ url: '/api/admin/users/bob', method: 'PATCH', body: '{"aiQuota":5,"disabled":false}' })
  })
  it('hors ligne → ApiError(0)', async () => {
    const f = vi.fn(async () => { throw new TypeError('offline') })
    await expect(getStats(f as unknown as typeof fetch)).rejects.toMatchObject({ status: 0 })
  })
})
