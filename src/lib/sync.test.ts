import 'fake-indexeddb/auto'
import type { Card } from 'ts-fsrs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { call, makeEnv } from '../../worker/src/test-helpers'
import { route } from '../../worker/src/router'
import { register } from './account'
import { db } from './db'
import { addXp } from './progress'
import { syncNow } from './sync'

type Env = ReturnType<typeof makeEnv>
const mk = () => {
  const env = makeEnv()
  const f = vi.fn(async (url: string, init?: RequestInit) => route(new Request(`https://app.test${url}`, init), env))
  return { env, f, fetch: f as unknown as typeof fetch }
}
const lastBody = (f: ReturnType<typeof mk>['f']) => JSON.parse(((f.mock.calls.at(-1) as unknown as [string, RequestInit])[1]).body as string)
const empty = { cursor: 0, cards: [], kv: [], xp: [] }
const other = async (env: Env) => (await call(env, 'POST', '/api/login', { pseudo: 'ana', password: 'password1' })).body.token as string
const sumXp = async (env: Env) => (await env.DB.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM xp_events').first<{ n: number }>())!.n
const card = (stability: number, lastReview: number): Card =>
  ({ due: new Date(lastReview + 86_400_000), stability, difficulty: 5, elapsed_days: 0, scheduled_days: 1, reps: 3, lapses: 0, state: 2, last_review: new Date(lastReview) }) as unknown as Card

async function boot() {
  const s = mk()
  await register('ana', 'password1', 'abc', s.fetch)
  return s
}
beforeEach(async () => { for (const t of [db.meta, db.cards, db.extra, db.xpLog, db.syncSnap]) await t.clear() })

describe('synchro côté appareil', () => {
  it('première synchro avec 500 XP locaux sans journal : événement import (total oui, semaine non)', async () => {
    const { env, fetch } = await boot()
    await db.meta.put({ key: 'xp', value: 500 })
    expect((await syncNow(fetch)).ok).toBe(true)
    const t = await other(env)
    const r = await call(env, 'POST', '/api/sync', empty, t)
    expect(r.body.xpTotal).toBe(500); expect(r.body.xpWeek).toBe(0)
    expect((await db.meta.get('xp'))?.value).toBe(500)
  })
  it('un nouveau gain après synchro n’envoie que lui (pas de second import)', async () => {
    const { env, fetch } = await boot()
    await db.meta.put({ key: 'xp', value: 500 })
    await syncNow(fetch)
    await addXp(40)
    await syncNow(fetch)
    await syncNow(fetch)
    expect(await sumXp(env)).toBe(540)
    expect((await db.meta.get('xp'))?.value).toBe(540)
  })
  it('deux appareils gagnent 40 et 60, synchro B,A,B → 100 partout', async () => {
    const { env, fetch } = await boot()
    await addXp(40)
    const t = await other(env)
    await call(env, 'POST', '/api/sync', { ...empty, xp: [{ id: 'dev-b', at: Date.now(), amount: 60, lang: 'en' }] }, t)
    await syncNow(fetch)
    expect((await db.meta.get('xp'))?.value).toBe(100)
    expect((await call(env, 'POST', '/api/sync', empty, t)).body.xpTotal).toBe(100)
    expect(await sumXp(env)).toBe(100)
  })
  it('un réglage de l’autre appareil est reçu', async () => {
    const { env, fetch } = await boot()
    const t = await other(env)
    await call(env, 'POST', '/api/sync', { ...empty, kv: [{ key: 'level:it', value: 'A1', updatedAt: Date.now() + 1000 }] }, t)
    await syncNow(fetch)
    expect((await db.meta.get('level:it'))?.value).toBe('A1')
  })
  it('carte plus récente de l’autre appareil gagne, dates revenues en Date', async () => {
    const { env, fetch } = await boot()
    await db.cards.put({ id: 'airport-01', card: card(2, Date.now() - 1e7), due: 0 })
    await syncNow(fetch)
    const t = await other(env)
    const remote = JSON.parse(JSON.stringify(card(9, Date.now() + 5000)))
    await call(env, 'POST', '/api/sync', { ...empty, cards: [{ id: 'airport-01', data: remote, updatedAt: Date.now() + 5000 }] }, t)
    await syncNow(fetch)
    const row = (await db.cards.get('airport-01'))!
    expect(row.card.stability).toBe(9)
    expect(row.card.due).toBeInstanceOf(Date)
    expect(row.due).toBe(row.card.due.getTime())
  })
  it('tampons des deux appareils réunis, puis renvoyés', async () => {
    const { env, fetch } = await boot()
    await db.meta.put({ key: 'stamps', value: ['airport'] })
    const t = await other(env)
    await call(env, 'POST', '/api/sync', { ...empty, kv: [{ key: 'stamps', value: ['it-airport'], updatedAt: Date.now() }] }, t)
    await syncNow(fetch)
    expect(((await db.meta.get('stamps'))!.value as string[]).sort()).toEqual(['airport', 'it-airport'])
    await syncNow(fetch)
    const r = await call(env, 'POST', '/api/sync', empty, t)
    expect((r.body.kv.find((k: any) => k.key === 'stamps').value as string[]).sort()).toEqual(['airport', 'it-airport'])
  })
  it('sans changement, la synchro n’envoie rien', async () => {
    const { fetch, f } = await boot()
    await db.meta.put({ key: 'level', value: 'A1' })
    await db.cards.put({ id: 'c', card: card(3, Date.now() - 1000), due: 0 })
    await addXp(10)
    await syncNow(fetch)
    await syncNow(fetch)
    const b = lastBody(f)
    expect(b.cards).toEqual([]); expect(b.kv).toEqual([]); expect(b.xp).toEqual([])
  })
  it('n’envoie jamais ai, xp, account, lang ni syncCursor', async () => {
    const { fetch, f } = await boot()
    await db.meta.bulkPut([{ key: 'ai', value: { token: 'x' } }, { key: 'xp', value: 5 }, { key: 'lang', value: 'it' }, { key: 'rate', value: 1 }])
    await syncNow(fetch)
    const sentKeys = f.mock.calls.flatMap((c) => (JSON.parse(((c as unknown as [string, RequestInit])[1]).body as string).kv ?? []).map((k: any) => k.key))
    expect(sentKeys).toContain('rate')
    for (const k of ['ai', 'xp', 'account', 'lang', 'syncCursor']) expect(sentKeys).not.toContain(k)
  })
  it('hors ligne : {ok:false,reason:offline} et rien de modifié', async () => {
    await boot()
    await addXp(10)
    const before = JSON.stringify(await db.meta.toArray())
    const r = await syncNow((async () => { throw new TypeError('offline') }) as unknown as typeof fetch)
    expect(r).toEqual({ ok: false, reason: 'offline' })
    expect(JSON.stringify(await db.meta.toArray())).toBe(before)
    expect((await db.xpLog.toArray())[0].sent).toBe(0)
  })
  it('401 : unauthorized, jeton effacé, données intactes', async () => {
    const { env, fetch } = await boot()
    await addXp(10)
    await env.DB.prepare('DELETE FROM sessions').run()
    expect(await syncNow(fetch)).toEqual({ ok: false, reason: 'unauthorized' })
    expect(await db.meta.get('account')).toBeUndefined()
    expect((await db.meta.get('xp'))?.value).toBe(10)
  })
  it('sans compte : no-account, aucun appel réseau', async () => {
    const f = vi.fn()
    expect(await syncNow(f as unknown as typeof fetch)).toEqual({ ok: false, reason: 'no-account' })
    expect(f).not.toHaveBeenCalled()
  })
  it('synchroniser deux fois donne le même état', async () => {
    const { fetch } = await boot()
    await db.meta.put({ key: 'level', value: 'A2' }); await addXp(25)
    await db.cards.put({ id: 'c', card: card(3, Date.now() - 1000), due: 1 })
    await syncNow(fetch)
    const snap = async () => JSON.stringify([await db.meta.orderBy('key').toArray(), await db.cards.toArray()])
    const a = await snap(); await syncNow(fetch)
    expect(await snap()).toBe(a)
  })
  it('horloge en retard : le serveur renvoie le gagnant et l’appareil converge', async () => {
    const { env, fetch } = await boot()
    const t = await other(env)
    await call(env, 'POST', '/api/sync', { ...empty, kv: [{ key: 'rate', value: 1.3, updatedAt: Date.now() + 1e7 }] }, t)
    await db.meta.put({ key: 'rate', value: 0.7 })
    await syncNow(fetch)
    expect((await db.meta.get('rate'))?.value).toBe(1.3)
  })
  it('les phrases ajoutées par l’IA voyagent avec le compte', async () => {
    const { env, fetch } = await boot()
    await db.extra.put({ id: 'ai-it-1', en: 'Buongiorno', fr: 'Bonjour', lang: 'it' })
    await syncNow(fetch)
    const t = await other(env)
    const r = await call(env, 'POST', '/api/sync', empty, t)
    expect(r.body.cards.map((c: any) => c.id)).toContain('extra:ai-it-1')
    await db.extra.clear(); await db.syncSnap.clear(); await db.meta.delete('syncCursor')
    await syncNow(fetch)
    expect((await db.extra.get('ai-it-1'))?.fr).toBe('Bonjour')
  })
})
