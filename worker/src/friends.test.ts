import { describe, expect, it } from 'vitest'
import { call, makeEnv, signup } from './test-helpers'

const NOW = Date.parse('2026-12-16T12:00:00Z') // semaine Paris : lundi 2026-12-14
type Env = ReturnType<typeof makeEnv>
const push = (env: Env, t: string, b: object) => call(env, 'POST', '/api/sync', { cursor: 0, cards: [], kv: [], xp: [], ...b }, t, { now: NOW })
const ask = (env: Env, t: string, pseudo: string) => call(env, 'POST', '/api/friends/request', { pseudo }, t, { now: NOW })
const accept = (env: Env, t: string, pseudo: string) => call(env, 'POST', '/api/friends/accept', { pseudo }, t, { now: NOW })
const get = (env: Env, t: string, path: string) => call(env, 'GET', path, undefined, t, { now: NOW })
async function duo(env: Env) {
  const a = await signup(env, 'ana'); const b = await signup(env, 'bob')
  await ask(env, a, 'bob'); await accept(env, b, 'ana')
  return { a, b }
}
const xp = (id: string, amount: number, at = NOW - 1000, weekly = true) => ({ id, at, amount, lang: 'en', weekly })

describe('amis', () => {
  it('demande → l’autre voit incoming ; accepte → les deux se voient', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await signup(env, 'bob')
    expect((await ask(env, a, 'bob')).status).toBe(204)
    expect((await get(env, b, '/api/friends')).body.incoming).toEqual([{ pseudo: 'ana', avatar: 'a01' }])
    expect((await get(env, a, '/api/friends')).body.outgoing).toEqual([{ pseudo: 'bob' }])
    await accept(env, b, 'ana')
    expect((await get(env, a, '/api/friends')).body.friends).toEqual([{ pseudo: 'bob', avatar: 'a01' }])
    expect((await get(env, b, '/api/friends')).body.friends).toEqual([{ pseudo: 'ana', avatar: 'a01' }])
  })
  it('demande croisée → devient ami', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await signup(env, 'bob')
    await ask(env, a, 'bob'); await ask(env, b, 'ana')
    expect((await get(env, a, '/api/friends')).body.friends).toHaveLength(1)
  })
  it('refuser supprime la demande', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); const b = await signup(env, 'bob')
    await ask(env, a, 'bob')
    await call(env, 'POST', '/api/friends/decline', { pseudo: 'ana' }, b, { now: NOW })
    expect((await get(env, b, '/api/friends')).body).toEqual({ friends: [], incoming: [], outgoing: [] })
  })
  it('on ne peut pas accepter sa propre demande', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana'); await signup(env, 'bob')
    await ask(env, a, 'bob'); await accept(env, a, 'bob')
    expect((await get(env, a, '/api/friends')).body.friends).toEqual([])
  })
  it('demander à soi-même, un inconnu ou un ami : 204 et aucun effet', async () => {
    const env = makeEnv(); const { a } = await duo(env)
    for (const p of ['ana', 'inconnu', 'bob', 'x']) expect((await ask(env, a, p)).status).toBe(204)
    expect((await get(env, a, '/api/friends')).body.friends).toHaveLength(1)
  })
  it('retirer un ami coupe l’accès immédiatement', async () => {
    const env = makeEnv(); const { a, b } = await duo(env)
    await push(env, b, { xp: [xp('e', 50)] })
    expect((await get(env, a, '/api/friends/bob')).status).toBe(200)
    expect((await call(env, 'DELETE', '/api/friends/bob', undefined, a, { now: NOW })).status).toBe(204)
    expect((await get(env, a, '/api/friends/bob')).status).toBe(404)
    expect((await get(env, a, '/api/leaderboard?scope=week')).body.rows.map((r: any) => r.pseudo)).toEqual(['ana'])
  })
  it('suppression d’un compte : il disparaît des amis des autres', async () => {
    const env = makeEnv(); const { a, b } = await duo(env)
    await call(env, 'DELETE', '/api/me', { password: 'password1' }, b, { now: NOW })
    expect((await get(env, a, '/api/friends')).body.friends).toEqual([])
  })
})

describe('fiche et stats', () => {
  it('xpTotal, xpWeek, jours actifs, langues avec niveau, tampons et phrases acquises', async () => {
    const env = makeEnv(); const { a, b } = await duo(env)
    const monday = Date.parse('2026-12-13T23:00:00Z')
    await push(env, b, {
      xp: [xp('e1', 100, monday + 3_600_000), xp('e2', 30, monday + 2 * 3_600_000), xp('e3', 20, monday + 26 * 3_600_000), xp('imp', 500, NOW - 5, false), xp('old', 9, monday - 86_400_000)],
      kv: [{ key: 'level:it', value: 'A1', updatedAt: 1 }, { key: 'cefr:it', value: 'B2', updatedAt: 1 }, { key: 'stamps', value: ['airport', 'restaurant', 'it-airport', 'boss', 'boss-it-b1', 'boss-b1'], updatedAt: 1 }],
      cards: [
        { id: 'airport-01', data: { stability: 8, reps: 3, state: 2 }, updatedAt: 1 },
        { id: 'airport-02', data: { stability: 3, reps: 3, state: 2 }, updatedAt: 1 },
        { id: 'it-airport-01', data: { stability: 9, reps: 2, state: 2 }, updatedAt: 1 },
        { id: 'it-airport-02', data: { stability: 9, reps: 1, state: 2 }, updatedAt: 1 },
        { id: 'ai-es-1a2b', data: { stability: 20, reps: 5, state: 2 }, updatedAt: 1 },
        { id: 'ai-9z8y', data: { stability: 20, reps: 5, state: 1 }, updatedAt: 1 },
      ],
    })
    const r = await get(env, a, '/api/friends/bob')
    expect(r.status).toBe(200)
    expect(r.body).toEqual({
      pseudo: 'bob', avatar: 'a01', xpTotal: 659, xpWeek: 150, activeDaysWeek: 2,
      langs: [
        { lang: 'en', level: 'A0', cefr: 'A1', stamps: 4, acquired: 1 },
        { lang: 'es', level: 'A0', cefr: 'A1', stamps: 0, acquired: 1 },
        { lang: 'it', level: 'A1', cefr: 'B2', stamps: 2, acquired: 1 },
      ],
    })
  })
  it('/api/stats donne la même forme pour soi', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    await push(env, a, { xp: [xp('e', 10)] })
    expect((await get(env, a, '/api/stats')).body).toMatchObject({ pseudo: 'ana', xpTotal: 10, xpWeek: 10, activeDaysWeek: 1, langs: [] })
  })
  it('non-ami, inconnu, masqué : même 404, même corps', async () => {
    const env = makeEnv(); const { a, b } = await duo(env)
    await signup(env, 'cleo')
    await call(env, 'PATCH', '/api/me', { visible: false }, b)
    const hidden = await get(env, a, '/api/friends/bob')
    const stranger = await get(env, a, '/api/friends/cleo')
    const unknown = await get(env, a, '/api/friends/personne')
    expect(hidden.status).toBe(404)
    expect(stranger.text).toBe(hidden.text); expect(unknown.text).toBe(hidden.text)
  })
  it('un ami masqué reste dans la liste d’amis mais pas dans les classements des autres ; il voit les siens', async () => {
    const env = makeEnv(); const { a, b } = await duo(env)
    await push(env, a, { xp: [xp('ea', 10)] }); await push(env, b, { xp: [xp('eb', 99)] })
    await call(env, 'PATCH', '/api/me', { visible: false }, b)
    expect((await get(env, a, '/api/friends')).body.friends).toHaveLength(1)
    expect((await get(env, a, '/api/leaderboard?scope=total')).body.rows.map((r: any) => r.pseudo)).toEqual(['ana'])
    expect((await get(env, b, '/api/stats')).status).toBe(200)
    expect((await get(env, b, '/api/leaderboard?scope=total')).body.rows.map((r: any) => r.pseudo)).toEqual(['bob', 'ana'])
  })
})

describe('classement', () => {
  it('semaine : tri décroissant, me:true, exclut en attente et non-amis', async () => {
    const env = makeEnv(); const { a, b } = await duo(env)
    const c = await signup(env, 'cleo'); const d = await signup(env, 'dan')
    await ask(env, c, 'ana') // en attente, non acceptée
    await push(env, a, { xp: [xp('ea', 40)] }); await push(env, b, { xp: [xp('eb', 90)] })
    await push(env, c, { xp: [xp('ec', 500)] }); await push(env, d, { xp: [xp('ed', 700)] })
    const r = await get(env, a, '/api/leaderboard?scope=week')
    expect(r.body.rows).toEqual([
      { pseudo: 'bob', avatar: 'a01', xp: 90, me: false },
      { pseudo: 'ana', avatar: 'a01', xp: 40, me: true },
    ])
  })
  it('total inclut l’événement import ; la semaine l’ignore', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    await push(env, a, { xp: [xp('imp', 500, NOW - 1, false), xp('e', 5)] })
    expect((await get(env, a, '/api/leaderboard?scope=total')).body.rows[0].xp).toBe(505)
    expect((await get(env, a, '/api/leaderboard?scope=week')).body.rows[0].xp).toBe(5)
  })
  it('scope invalide → 400 ; sans session → 401', async () => {
    const env = makeEnv(); const a = await signup(env, 'ana')
    expect((await get(env, a, '/api/leaderboard?scope=zz')).status).toBe(400)
    expect((await call(env, 'GET', '/api/leaderboard?scope=week')).status).toBe(401)
  })
})
