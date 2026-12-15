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
