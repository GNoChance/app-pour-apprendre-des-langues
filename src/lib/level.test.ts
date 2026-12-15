import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { buildPlacement, levelFromPlacement, nextLevel, recordRun, getHistory } from './level'
import { listScenarios } from '../content'

type Run = { level: 'A0' | 'A1' | 'A2'; clean: number; total: number }
const run = (level: Run['level'], clean: number): Run => ({ level, clean, total: 10 })

describe('nextLevel (règles du spec)', () => {
  it('monte après 3 sessions > 80 % sans aide au niveau courant', () => {
    expect(nextLevel([run('A0', 9), run('A0', 9), run('A0', 10)], 'A0')).toBe('A1')
  })
  it('descend après 2 sessions < 50 %', () => {
    expect(nextLevel([run('A1', 4), run('A1', 3)], 'A1')).toBe('A0')
  })
  it('ne dépasse pas A2 ni ne descend sous A0', () => {
    expect(nextLevel([run('A2', 10), run('A2', 10), run('A2', 10)], 'A2')).toBe('A2')
    expect(nextLevel([run('A0', 1), run('A0', 1)], 'A0')).toBe('A0')
  })
  it('ignore les sessions faites à un autre niveau', () => {
    expect(nextLevel([run('A0', 10), run('A0', 10), run('A0', 10)], 'A1')).toBe('A1')
  })
  it('ne change rien avec trop peu de sessions ou un score moyen', () => {
    expect(nextLevel([run('A0', 10), run('A0', 10)], 'A0')).toBe('A0')
    expect(nextLevel([run('A0', 7), run('A0', 7), run('A0', 7)], 'A0')).toBe('A0')
  })
  it('80 % pile ne suffit pas (strictement supérieur)', () => {
    expect(nextLevel([run('A0', 8), run('A0', 8), run('A0', 8)], 'A0')).toBe('A0')
  })
})

describe('historique', () => {
  beforeEach(async () => { await db.meta.clear() })
  it('garde les 5 dernières sessions', async () => {
    for (let i = 0; i < 7; i++) await recordRun(run('A0', i))
    const h = await getHistory()
    expect(h).toHaveLength(5)
    expect(h[4].clean).toBe(6)
  })
})

describe('test de placement', () => {
  const phrases = listScenarios().flatMap((s) => s.variants.A0)
  it('8 questions à 3 choix, la bonne réponse est présente une seule fois', () => {
    const items = buildPlacement(phrases, () => 0.3)
    expect(items).toHaveLength(8)
    for (const it of items) {
      expect(it.options).toHaveLength(3)
      expect(new Set(it.options).size).toBe(3)
      expect(it.options[it.answerIndex]).toBe(it.phrase.fr)
    }
  })
  it('niveau selon le score', () => {
    expect(levelFromPlacement(2, 8)).toBe('A0')
    expect(levelFromPlacement(5, 8)).toBe('A1')
    expect(levelFromPlacement(7, 8)).toBe('A2')
    expect(levelFromPlacement(0, 0)).toBe('A0')
  })
})

import { setLevel } from './progress'
describe('changement de niveau', () => {
  beforeEach(async () => { await db.meta.clear() })
  it('repart d\'un historique vierge (pas de va-et-vient)', async () => {
    for (let i = 0; i < 3; i++) await recordRun(run('A0', 9))
    await setLevel('A1')
    expect(await getHistory()).toEqual([])
  })
  it('placement : pas deux choix identiques quand deux phrases ont la même traduction', () => {
    const mk = (id: string, fr: string) => ({ id, en: id, fr, audio: '', hint: '', vocab: [] })
    const pool = [mk('a', 'Un'), mk('b', 'Un'), mk('c', 'Deux'), mk('d', 'Trois'), mk('e', 'Quatre'), mk('f', 'Cinq'), mk('g', 'Six'), mk('h', 'Sept'), mk('i', 'Huit')]
    for (const it of buildPlacement(pool, () => 0.5)) expect(new Set(it.options).size).toBe(3)
  })
})
