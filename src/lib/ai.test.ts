import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { askAi, getAiConfig, setAiConfig } from './ai'
import { addExtraPhrase, findAnyPhrase } from './extra'
import { exportProgress, importProgress } from './export'

beforeEach(async () => { await db.meta.clear(); await db.cards.clear(); await db.extra.clear() })
const cfg = { url: 'https://w.example/chat', token: 'tok-SECRET' }
const input = { scenario: 'Aéroport', level: 'A0' as const, history: [], userText: 'Hello' }
const ok = { reply: 'Hi!', corrections: [], missed: [], suggestions: ['Yes.'] }

describe('askAi', () => {
  it('envoie le jeton et renvoie la réponse', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify(ok), { status: 200 }))
    expect((await askAi(cfg, input, f)).reply).toBe('Hi!')
    expect((f.mock.calls[0][1] as RequestInit).headers).toMatchObject({ 'x-app-token': 'tok-SECRET' })
  })
  it('remonte le message du serveur (429)', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'plafond atteint' }), { status: 429 }))
    await expect(askAi(cfg, input, f)).rejects.toThrow(/plafond atteint/)
  })
  it('signale un réseau coupé', async () => {
    await expect(askAi(cfg, input, vi.fn().mockRejectedValue(new TypeError('fail')))).rejects.toThrow(/connexion/)
  })
  it('refuse une réponse mal formée', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ nope: 1 }), { status: 200 }))
    await expect(askAi(cfg, input, f)).rejects.toThrow(/illisible/)
  })
  it('config non renseignée : message clair', async () => {
    await expect(askAi({ url: '', token: '' }, input, vi.fn())).rejects.toThrow(/configur/)
  })
})

describe('config IA', () => {
  it('se stocke et se relit', async () => {
    await setAiConfig(cfg)
    expect(await getAiConfig()).toEqual(cfg)
  })
  it('le jeton n\'apparaît jamais dans l\'export', async () => {
    await setAiConfig(cfg)
    expect(await exportProgress()).not.toContain('tok-SECRET')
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
