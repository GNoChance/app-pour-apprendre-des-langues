import { describe, expect, it } from 'vitest'
import { call, countingDb, makeEnv, signup } from './test-helpers'

const NOW = Date.parse('2026-12-16T12:00:00Z') // mercredi ; la semaine Paris commence le 2026-12-13T23:00:00Z
const empty = { cursor: 0, cards: [], kv: [], xp: [] }
const sync = (env: ReturnType<typeof makeEnv>, token: string, body: object, now = NOW) =>
  call(env, 'POST', '/api/sync', { ...empty, ...body }, token, { now })
const second = async (env: ReturnType<typeof makeEnv>, pseudo = 'ana') =>
  (await call(env, 'POST', '/api/login', { pseudo, password: 'password1' })).body.token as string

describe('synchro', () => {
  it('sans session → 401', async () => {
    expect((await call(makeEnv(), 'POST', '/api/sync', empty)).status).toBe(401)
  })
  it('un envoi puis un second appareil (cursor 0) récupère cartes et réglages', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    await sync(env, a, { cards: [{ id: 'airport-01', data: { stability: 3 }, updatedAt: 10 }], kv: [{ key: 'level:it', value: 'A1', updatedAt: 10 }] })
    const r = await sync(env, b, {})
    expect(r.body.cards).toEqual([{ id: 'airport-01', data: { stability: 3 }, updatedAt: 10 }])
    expect(r.body.kv).toEqual([{ key: 'level:it', value: 'A1', updatedAt: 10 }])
  })
  it('une carte plus ancienne n’écrase pas une plus récente ; égalité : le premier reste', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    await sync(env, a, { cards: [{ id: 'c', data: { v: 'new' }, updatedAt: 20 }] })
    await sync(env, a, { cards: [{ id: 'c', data: { v: 'old' }, updatedAt: 10 }] })
    await sync(env, a, { cards: [{ id: 'c', data: { v: 'same-time' }, updatedAt: 20 }] })
    expect((await sync(env, a, {})).body.cards[0].data).toEqual({ v: 'new' })
  })
  it('un envoi refusé (plus ancien) renvoie la ligne gagnante pour que l’appareil converge', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    await sync(env, a, { cards: [{ id: 'c', data: { v: 'serveur' }, updatedAt: 50 }], kv: [{ key: 'rate', value: 1.2, updatedAt: 50 }] })
    const first = await sync(env, b, {})
    const r = await sync(env, b, { cursor: first.body.cursor, cards: [{ id: 'c', data: { v: 'retard' }, updatedAt: 40 }], kv: [{ key: 'rate', value: 0.7, updatedAt: 40 }] })
    expect(r.body.cards).toEqual([{ id: 'c', data: { v: 'serveur' }, updatedAt: 50 }])
    expect(r.body.kv).toEqual([{ key: 'rate', value: 1.2, updatedAt: 50 }])
  })
  it('un réglage plus récent gagne', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    await sync(env, a, { kv: [{ key: 'rate', value: 0.9, updatedAt: 5 }] })
    await sync(env, a, { kv: [{ key: 'rate', value: 1.1, updatedAt: 9 }] })
    expect((await sync(env, a, {})).body.kv.find((k: any) => k.key === 'rate').value).toBe(1.1)
  })
  it('tampons : union de deux appareils', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    await sync(env, a, { kv: [{ key: 'stamps', value: ['airport'], updatedAt: 1 }] })
    const r = await sync(env, b, { kv: [{ key: 'stamps', value: ['it-airport'], updatedAt: 2 }] })
    expect(r.body.kv.find((k: any) => k.key === 'stamps').value).toEqual(['airport']) // B reçoit l'ancien, fusionne en local
    const c = await sync(env, a, {})
    expect(c.body.kv.find((k: any) => k.key === 'stamps').value.sort()).toEqual(['airport', 'it-airport'])
  })
  it('deux appareils gagnent chacun 100 XP → total 200 ; rejouer ne double rien', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    const ea = { id: 'ev-a', at: NOW - 1000, amount: 100, lang: 'en' }
    const eb = { id: 'ev-b', at: NOW - 500, amount: 100, lang: 'it' }
    await sync(env, a, { xp: [ea] })
    expect((await sync(env, b, { xp: [eb] })).body.xpTotal).toBe(200)
    expect((await sync(env, a, { xp: [ea] })).body.xpTotal).toBe(200)
    expect((await sync(env, b, { xp: [eb, ea] })).body.xpTotal).toBe(200)
  })
  it('envoi interrompu puis rejoué avec 3 événements dont 1 connu → 3 au total', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const ev = (i: number) => ({ id: `e${i}`, at: NOW - 100, amount: 10, lang: 'en' })
    await sync(env, a, { xp: [ev(1)] })
    expect((await sync(env, a, { xp: [ev(1), ev(2), ev(3)] })).body.xpTotal).toBe(30)
  })
  it('weekly:false compte au total pas à la semaine ; la semaine précédente non plus', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const weekStart = Date.parse('2026-12-13T23:00:00Z')
    const r = await sync(env, a, { xp: [
      { id: 'imp', at: NOW - 10, amount: 500, lang: 'en', weekly: false },
      { id: 'old', at: weekStart - 3_600_000, amount: 40, lang: 'en' },
      { id: 'cur', at: weekStart + 3_600_000, amount: 7, lang: 'en' },
    ] })
    expect(r.body.xpTotal).toBe(547)
    expect(r.body.xpWeek).toBe(7)
  })
  it('clé de réglage inconnue ignorée', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    await sync(env, a, { kv: [{ key: 'ai', value: { token: 'secret' }, updatedAt: 1 }, { key: 'xp', value: 99999, updatedAt: 1 }] })
    expect((await sync(env, b, {})).body.kv).toEqual([])
  })
  it('limites : 501 cartes, 201 réglages, 501 événements, montant absurde → 400', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const cards = Array.from({ length: 501 }, (_, i) => ({ id: `c${i}`, data: {}, updatedAt: 1 }))
    expect((await sync(env, a, { cards })).status).toBe(400)
    const kv = Array.from({ length: 201 }, () => ({ key: 'rate', value: 1, updatedAt: 1 }))
    expect((await sync(env, a, { kv })).status).toBe(400)
    const xp = Array.from({ length: 501 }, (_, i) => ({ id: `e${i}`, at: NOW, amount: 1, lang: 'en' }))
    expect((await sync(env, a, { xp })).status).toBe(400)
    expect((await sync(env, a, { xp: [{ id: 'big', at: NOW, amount: 1e9, lang: 'en' }] })).status).toBe(400)
    expect((await sync(env, a, { xp: [{ id: 'frac', at: NOW, amount: 1.5, lang: 'en' }] })).status).toBe(400)
  })
  it('curseur : un second appel avec le curseur reçu ne renvoie rien de nouveau', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    await sync(env, a, { cards: [{ id: 'c', data: {}, updatedAt: 1 }] })
    const first = await sync(env, b, {})
    expect(first.body.cards).toHaveLength(1)
    const again = await sync(env, b, { cursor: first.body.cursor })
    expect(again.body.cards).toEqual([])
    expect(again.body.cursor).toBe(first.body.cursor)
  })
  it('ses propres envois reviennent au plus une fois (écho sans effet), puis plus rien', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const r = await sync(env, a, { cards: [{ id: 'c', data: {}, updatedAt: 1 }] })
    expect(r.body.cards).toEqual([])
    const echo = await sync(env, a, { cursor: r.body.cursor })
    expect(echo.body.cards).toHaveLength(1)
    expect((await sync(env, a, { cursor: echo.body.cursor })).body.cards).toEqual([])
  })
  it('le curseur d’un appareil qui écrit n’avance jamais au-delà de ce qu’il a lu (pas de ligne ratée si un autre appareil écrit en même temps)', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await second(env)
    const r = await sync(env, a, { cards: [{ id: 'c1', data: {}, updatedAt: 1 }] })
    expect(r.body.cursor).toBe(0)
    await sync(env, b, { cards: [{ id: 'c2', data: {}, updatedAt: 1 }] })
    const next = await sync(env, a, { cursor: r.body.cursor })
    expect(next.body.cards.map((c: any) => c.id).sort()).toEqual(['c1', 'c2'])
  })
  const realCard = (i: number) => ({ id: `airport-${String(i).padStart(4, '0')}`, updatedAt: 1 + i, data: { due: '2026-12-20T10:00:00.000Z', stability: 12.345678, difficulty: 5.4321, elapsed_days: 3, scheduled_days: 7, learning_steps: 0, reps: 4, lapses: 0, state: 2, last_review: '2026-12-13T10:00:00.000Z' } })
  it('un lot réaliste de 450 vraies cartes (~110 Ko) est accepté', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const cards = Array.from({ length: 450 }, (_, i) => realCard(i))
    expect(JSON.stringify(cards).length).toBeGreaterThan(100_000)
    expect((await sync(env, a, { cards })).status).toBe(200)
    expect((await sync(env, await second(env), {})).body.cards).toHaveLength(450)
  })
  it('D1 : moins de 30 requêtes par synchro même avec 400 cartes + 150 réglages + 400 événements (limite 50 en offre gratuite), y compris quand tout est refusé', async () => {
    const counter = countingDb(makeEnv().DB); const env = makeEnv({ DB: counter.db })
    const a = await signup(env, 'ana')
    const letters = 'abcdefghijklmnopqrstuvwxyz'
    const kv = Array.from({ length: 150 }, (_, i) => ({ key: `level:${letters[i % 26]}${letters[Math.floor(i / 26)]}`, value: 'A1', updatedAt: 5 }))
    const body = { cards: Array.from({ length: 400 }, (_, i) => realCard(i)), kv, xp: Array.from({ length: 400 }, (_, i) => ({ id: `e${i}`, at: NOW - 100, amount: 1, lang: 'en' })) }
    counter.reset(); expect((await sync(env, a, body)).status).toBe(200); expect(counter.count()).toBeLessThan(30)
    counter.reset(); const again = await sync(env, a, body); expect(again.status).toBe(200); expect(counter.count()).toBeLessThan(30)
    expect(again.body.cards).toHaveLength(400) // tout refusé (mêmes dates) : les lignes gagnantes reviennent
  })
  it('un utilisateur ne voit jamais les données d’un autre', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await signup(env, 'bob')
    await sync(env, a, { cards: [{ id: 'c', data: { x: 1 }, updatedAt: 1 }], xp: [{ id: 'e', at: NOW, amount: 50, lang: 'en' }] })
    const r = await sync(env, b, {})
    expect(r.body.cards).toEqual([]); expect(r.body.xpTotal).toBe(0)
  })
  it('un événement daté dans le futur est ramené à maintenant (pas d’avance sur la semaine)', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    const r = await sync(env, a, { xp: [{ id: 'f', at: NOW + 30 * 86_400_000, amount: 10, lang: 'en' }] })
    expect(r.body.xpWeek).toBe(10)
    const next = await sync(env, a, {}, NOW + 8 * 86_400_000)
    expect(next.body.xpWeek).toBe(0)
  })
})
