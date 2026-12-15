import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { reviewCard } from './srs'
import { addXp, getXp } from './progress'
import { exportProgress, importProgress } from './export'

const T0 = new Date('2026-01-01T09:00:00Z')
beforeEach(async () => { await db.cards.clear(); await db.meta.clear() })

describe('export / import de la progression', () => {
  it('restitue les mêmes cartes et le même XP après un aller-retour', async () => {
    await reviewCard('p1', 'good', T0)
    await reviewCard('p2', 'again', T0)
    await addXp(120)
    const dump = await exportProgress()
    const before = (await db.cards.toArray()).map((c) => ({ id: c.id, due: +c.due, s: c.card.stability })).sort((a, b) => a.id.localeCompare(b.id))
    await db.cards.clear(); await db.meta.clear()
    await importProgress(dump)
    const after = (await db.cards.toArray()).map((c) => ({ id: c.id, due: +c.due, s: c.card.stability })).sort((a, b) => a.id.localeCompare(b.id))
    expect(after).toEqual(before)
    expect(await getXp()).toBe(120)
  })
  it('refuse un JSON invalide sans toucher aux données', async () => {
    await reviewCard('p1', 'good', T0)
    await expect(importProgress('{pas du json')).rejects.toThrow(/invalide/)
    expect(await db.cards.count()).toBe(1)
  })
  it('refuse une autre version sans toucher aux données', async () => {
    await reviewCard('p1', 'good', T0)
    await expect(importProgress(JSON.stringify({ version: 2, cards: [], meta: [] }))).rejects.toThrow(/version/)
    expect(await db.cards.count()).toBe(1)
  })
})

describe('import : validation des réglages', () => {
  const dump = (meta: unknown[]) => JSON.stringify({ version: 1, cards: [], meta })
  it('refuse un niveau inconnu sans toucher aux données', async () => {
    await reviewCard('p1', 'good', T0)
    await expect(importProgress(dump([{ key: 'level', value: 'B1' }]))).rejects.toThrow(/level/)
    expect(await db.cards.count()).toBe(1)
  })
  it('refuse un XP négatif ou non numérique', async () => {
    await expect(importProgress(dump([{ key: 'xp', value: -5 }]))).rejects.toThrow(/xp/)
    await expect(importProgress(dump([{ key: 'xp', value: 'beaucoup' }]))).rejects.toThrow(/xp/)
  })
  it('ignore les clés inconnues', async () => {
    await importProgress(dump([{ key: 'xp', value: 50 }, { key: 'autre', value: 1 }]))
    expect((await db.meta.get('xp'))?.value).toBe(50)
    expect(await db.meta.get('autre')).toBeUndefined()
  })
})

describe('import : parcours conservé', () => {
  const dump = (meta: unknown[]) => JSON.stringify({ version: 1, cards: [], meta })
  it('garde tampons, historique et placement', async () => {
    const run = { level: 'A1', clean: 8, total: 10 }
    await importProgress(dump([{ key: 'stamps', value: ['airport'] }, { key: 'history', value: [run] }, { key: 'placed', value: true }]))
    expect((await db.meta.get('stamps'))?.value).toEqual(['airport'])
    expect((await db.meta.get('history'))?.value).toEqual([run])
    expect((await db.meta.get('placed'))?.value).toBe(true)
  })
  it('refuse des tampons mal formés', async () => {
    await expect(importProgress(dump([{ key: 'stamps', value: 'airport' }]))).rejects.toThrow(/stamps/)
    await expect(importProgress(dump([{ key: 'history', value: [{ level: 'B2', clean: 1, total: 2 }] }]))).rejects.toThrow(/history/)
  })
})

describe('import d\'une sauvegarde ancienne', () => {
  it('ne relance pas le test de placement (placed forcé à vrai)', async () => {
    await importProgress(JSON.stringify({ version: 1, cards: [], meta: [{ key: 'level', value: 'A1' }] }))
    expect((await db.meta.get('placed'))?.value).toBe(true)
  })
})
