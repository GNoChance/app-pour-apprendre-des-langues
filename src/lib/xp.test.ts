import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { addXp, getXp } from './progress'

beforeEach(async () => { await db.meta.clear(); await db.xpLog.clear() })

describe('journal d’XP', () => {
  it('addXp incrémente le total ET crée un événement à envoyer', async () => {
    expect(await addXp(40, 'it')).toBe(40)
    expect(await getXp()).toBe(40)
    const log = await db.xpLog.toArray()
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ amount: 40, lang: 'it', weekly: true, sent: 0 })
  })
  it('deux appels → deux ids différents et total cumulé', async () => {
    await addXp(10); await addXp(5)
    const ids = (await db.xpLog.toArray()).map((e) => e.id)
    expect(new Set(ids).size).toBe(2)
    expect(await getXp()).toBe(15)
  })
})
