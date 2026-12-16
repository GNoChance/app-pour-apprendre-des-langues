import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { askAi } from './ai'
import { addExtraPhrase, findAnyPhrase } from './extra'
import { exportProgress, importProgress } from './export'

beforeEach(async () => { await db.meta.clear(); await db.cards.clear(); await db.extra.clear() })
const input = { scenario: 'Aéroport', level: 'A0' as const, history: [], userText: 'Hello' }
const ok = { reply: 'Hi!', corrections: [], missed: [], suggestions: ['Yes.'] }
const logged = () => db.meta.put({ key: 'account', value: { token: 'tok-SECRET', pseudo: 'ana' } })
const reply = (status: number, body: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))

describe('askAi (par le compte)', () => {
  it('envoie la requête sur /api/ai avec le jeton de session et renvoie la réponse', async () => {
    await logged()
    const f = reply(200, ok)
    expect((await askAi(input, f)).reply).toBe('Hi!')
    expect(f.mock.calls[0][0]).toBe('/api/ai')
    expect((f.mock.calls[0][1] as RequestInit).headers).toMatchObject({ authorization: 'Bearer tok-SECRET' })
  })
  it('429 → message de quota', async () => {
    await logged()
    await expect(askAi(input, reply(429, { error: 'Quota du jour atteint, reviens demain.' }))).rejects.toThrow(/Quota du jour/)
  })
  it('401 → demande de se connecter', async () => {
    await logged()
    await expect(askAi(input, reply(401, { error: 'Connexion requise.' }))).rejects.toThrow(/Connecte-toi/)
  })
  it('sans compte local → message de connexion sans appel réseau', async () => {
    const f = vi.fn()
    await expect(askAi(input, f)).rejects.toThrow(/Connecte-toi/)
    expect(f).not.toHaveBeenCalled()
  })
  it('signale un réseau coupé', async () => {
    await logged()
    await expect(askAi(input, vi.fn().mockRejectedValue(new TypeError('fail')))).rejects.toThrow(/connexion/)
  })
  it('refuse une réponse mal formée', async () => {
    await logged()
    await expect(askAi(input, reply(200, { nope: 1 }))).rejects.toThrow(/illisible/)
  })
})

describe('le compte n\'est jamais exporté', () => {
  it('l\'export ne contient ni le jeton de session ni l\'état de synchro', async () => {
    await logged()
    await db.meta.bulkPut([{ key: 'syncCursor', value: 5 }, { key: 'xpSynced', value: 9 }, { key: 'xp', value: 3 }])
    const dump = await exportProgress()
    expect(dump).not.toContain('tok-SECRET')
    expect(dump).not.toContain('syncCursor')
    expect(dump).not.toContain('xpSynced')
  })
  it('importer une sauvegarde garde la session ouverte', async () => {
    await logged()
    await db.meta.put({ key: 'xp', value: 3 })
    const dump = await exportProgress()
    await importProgress(dump)
    expect((await db.meta.get('account'))?.value).toMatchObject({ token: 'tok-SECRET' })
  })
  it('un ancien fichier contenant une clé ai est accepté, la clé est ignorée', async () => {
    const old = JSON.stringify({ version: 1, exportedAt: '2026-01-01', cards: [], meta: [{ key: 'ai', value: { token: 'x' } }, { key: 'xp', value: 7 }] })
    await importProgress(old)
    expect(await db.meta.get('ai')).toBeUndefined()
    expect((await db.meta.get('xp'))?.value).toBe(7)
  })
})

describe('phrases venues de l\'IA', () => {
  it('un id stable : la même phrase n\'est stockée qu\'une fois', async () => {
    const a = await addExtraPhrase({ en: 'Aisle seat', fr: 'Siège couloir' })
    const b = await addExtraPhrase({ en: 'aisle seat ', fr: 'Siège couloir' })
    expect(a.id).toBe(b.id)
    expect(await db.extra.count()).toBe(1)
  })
  it('crée une carte à revoir immédiatement', async () => {
    const p = await addExtraPhrase({ en: 'Boarding pass', fr: 'Carte d\'embarquement' })
    expect((await db.cards.get(p.id))?.id).toBe(p.id)
  })
  it('findAnyPhrase retrouve une phrase IA ou un scénario', async () => {
    const p = await addExtraPhrase({ en: 'Gate', fr: 'Porte' })
    expect((await findAnyPhrase(p.id))?.en).toBe('Gate')
    expect((await findAnyPhrase('airport-05'))?.en).toBe('Window or aisle?')
    expect(await findAnyPhrase('inconnue')).toBeUndefined()
  })
  it('survit à un export puis un import', async () => {
    const p = await addExtraPhrase({ en: 'Gate', fr: 'Porte' })
    const dump = await exportProgress()
    await db.extra.clear(); await db.cards.clear()
    await importProgress(dump)
    expect((await findAnyPhrase(p.id))?.fr).toBe('Porte')
  })
})

import { duePhrases } from './extra'
import { reviewCard } from './srs'
describe('cartes orphelines', () => {
  it('duePhrases ignore les cartes dont la phrase n\'existe plus', async () => {
    await reviewCard('fantome-99', 'again')
    const p = await addExtraPhrase({ en: 'Gate', fr: 'Porte' })
    const due = await duePhrases(new Date(Date.now() + 3600_000))
    expect(due.map((x) => x.id)).toEqual([p.id])
  })
})
