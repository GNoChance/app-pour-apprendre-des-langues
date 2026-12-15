import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { dueCards, isAcquired, reviewCard } from './srs'

const T0 = new Date('2026-01-01T09:00:00Z')
const days = (d: Date, n: number) => new Date(d.getTime() + n * 86400000)

beforeEach(async () => { await db.cards.clear(); await db.meta.clear() })

describe('répétition espacée', () => {
  it('une carte ratée (again) est due le jour même', async () => {
    await reviewCard('p1', 'again', T0)
    expect(await dueCards(days(T0, 0.01))).toContain('p1')
  })
  it('good répété repousse l\'échéance', async () => {
    await reviewCard('p1', 'good', T0)
    const first = (await db.cards.get('p1'))!.due
    await reviewCard('p1', 'good', new Date(first))
    const second = (await db.cards.get('p1'))!.due
    expect(second).toBeGreaterThan(first)
  })
  it('isAcquired est faux après 1 révision', async () => {
    await reviewCard('p1', 'good', T0)
    expect(await isAcquired('p1')).toBe(false)
  })
  it('isAcquired devient vrai quand la stabilité atteint 7 jours', async () => {
    let now = T0
    for (let i = 0; i < 6; i++) {
      await reviewCard('p1', 'good', now)
      now = new Date((await db.cards.get('p1'))!.due)
    }
    expect(await isAcquired('p1')).toBe(true)
  })
  it('une carte inconnue n\'est pas acquise', async () => {
    expect(await isAcquired('nope')).toBe(false)
  })
  it('dueCards ne liste pas les cartes pas encore dues', async () => {
    await reviewCard('p1', 'easy', T0)
    await reviewCard('p1', 'easy', new Date((await db.cards.get('p1'))!.due))
    expect(await dueCards(T0)).not.toContain('p1')
  })
})

describe('phrase acquise : pas trop tôt', () => {
  it('« easy » sur une carte neuve ne la rend pas acquise', async () => {
    await reviewCard('p9', 'easy', T0)
    expect(await isAcquired('p9')).toBe(false)
  })
})
