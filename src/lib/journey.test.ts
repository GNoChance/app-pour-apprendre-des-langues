import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { listScenarios } from '../content'
import { BOSS_ID, bossUnlocked, buildBoss, completeRun, getStamps, isUnlocked, STAMP_THRESHOLD } from './journey'

beforeEach(async () => { await db.meta.clear() })
const sc = listScenarios()

describe('tampons', () => {
  it('un tampon est gagné à 80 % sans aide', async () => {
    expect(STAMP_THRESHOLD).toBe(0.8)
    expect(await completeRun('airport', 8, 10)).toBe(true)
    expect(await getStamps()).toEqual(['airport'])
  })
  it('pas de tampon en dessous du seuil', async () => {
    expect(await completeRun('airport', 7, 10)).toBe(false)
    expect(await getStamps()).toEqual([])
  })
  it('ne duplique pas un tampon déjà gagné', async () => {
    await completeRun('airport', 10, 10); await completeRun('airport', 10, 10)
    expect(await getStamps()).toEqual(['airport'])
  })
  it('total 0 : aucun tampon, pas de division par zéro', async () => {
    expect(await completeRun('airport', 0, 0)).toBe(false)
  })
})

describe('déblocage', () => {
  it('seule la première étape est ouverte au départ', () => {
    expect(isUnlocked(sc, [], sc[0].id)).toBe(true)
    expect(isUnlocked(sc, [], sc[1].id)).toBe(false)
  })
  it('une étape s\'ouvre quand la précédente a son tampon', () => {
    expect(isUnlocked(sc, [sc[0].id], sc[1].id)).toBe(true)
    expect(isUnlocked(sc, [sc[0].id], sc[2].id)).toBe(false)
  })
  it('le boss s\'ouvre quand toutes les étapes sont tamponnées', () => {
    expect(bossUnlocked(sc, sc.slice(1).map((s) => s.id))).toBe(false)
    expect(bossUnlocked(sc, sc.map((s) => s.id))).toBe(true)
  })
})

describe('boss', () => {
  it('construit 10 phrases libres (A2) uniques issues des étapes', () => {
    const steps = buildBoss(sc, () => 0.42)
    expect(steps).toHaveLength(10)
    expect(steps.every((s) => s.mode === 'free')).toBe(true)
    expect(new Set(steps.map((s) => s.phrase.id)).size).toBe(10)
  })
  it('un tampon de boss se range sous BOSS_ID', async () => {
    await completeRun(BOSS_ID, 9, 10)
    expect(await getStamps()).toContain(BOSS_ID)
  })
})

describe('déblocage durable', () => {
  it('une étape déjà tamponnée reste ouverte même si l\'ordre des étapes change', () => {
    expect(isUnlocked(sc, [sc[3].id], sc[3].id)).toBe(true)
  })
})
