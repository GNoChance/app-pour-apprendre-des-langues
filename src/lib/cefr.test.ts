import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { getCefr, setCefr } from './progress'
import { bossIdAt, cefrAfter } from './journey'
import { buildBank, nextQuestion, recordAnswer, resultOf, startPlacement, aidFor, PLACEMENT_MAX } from './placement'
import { CEFRS, type Cefr, type Phrase, type Scenario } from '../content/types'

const sc = (id: string, cefr: Cefr): Scenario => {
  const phrases: Phrase[] = Array.from({ length: 12 }, (_, i) => ({ id: `${id}-${i}`, en: `${id} phrase ${i}`, fr: `${id} traduction ${i}`, audio: `${id}-${i}.mp3`, hint: '', vocab: [] }))
  return { id, title: id, lang: 'en', icon: '◆', order: 1, cefr, variants: { A0: phrases, A1: phrases, A2: phrases } }
}

describe('niveau CECR enregistré', () => {
  beforeEach(async () => { await db.meta.clear() })
  it('A1 par défaut, un niveau par langue, une valeur inconnue retombe sur A1', async () => {
    expect(await getCefr('en')).toBe('A1')
    await setCefr('B2', 'it'); await setCefr('C1', 'en')
    expect(await getCefr('it')).toBe('B2'); expect(await getCefr('en')).toBe('C1'); expect(await getCefr('es')).toBe('A1')
    await db.meta.put({ key: 'cefr:es', value: 'Z9' })
    expect(await getCefr('es')).toBe('A1')
  })
})

describe('boss et montée de niveau', () => {
  it('le boss A1 garde son ancien id (tampons existants), les autres sont par niveau et par langue', () => {
    expect(bossIdAt('en', 'A1')).toBe('boss'); expect(bossIdAt('it', 'A1')).toBe('boss-it')
    expect(bossIdAt('en', 'B1')).toBe('boss-b1'); expect(bossIdAt('es', 'C2')).toBe('boss-es-c2')
  })
  const three = [sc('a', 'B1'), sc('b', 'B1'), sc('c', 'B1')]
  it('on monte quand les 3 scénarios ET le boss du niveau sont tamponnés', () => {
    expect(cefrAfter('B1', three, ['a', 'b', 'c', 'boss-b1'], 'en')).toBe('B2')
    expect(cefrAfter('B1', three, ['a', 'b', 'c'], 'en')).toBe('B1')
    expect(cefrAfter('B1', three, ['a', 'b', 'boss-b1'], 'en')).toBe('B1')
  })
  it('on ne monte pas au-delà de C2, ni sans scénario', () => {
    expect(cefrAfter('C2', [sc('z', 'C2')], ['z', 'boss-c2'], 'en')).toBe('C2')
    expect(cefrAfter('B2', [], ['boss-b2'], 'en')).toBe('B2')
  })
})

describe('placement adaptatif', () => {
  const bank = buildBank(CEFRS.flatMap((c) => [sc(`${c}x`, c), sc(`${c}y`, c), sc(`${c}z`, c)]))
  /** Candidat de niveau `ability` : répond juste si la question est de son niveau ou en dessous. */
  const sit = (ability: Cefr | null, seed = 1) => {
    let s = startPlacement(); const asked: string[] = []; const levels: Cefr[] = []
    let r = seed; const rng = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    while (s.asked < PLACEMENT_MAX && !s.done) {
      const q = nextQuestion(s, bank, rng)
      asked.push(q.phrase.id); levels.push(q.cefr)
      expect(q.options).toHaveLength(4); expect(q.options[q.answerIndex]).toBe(q.phrase.fr)
      const ok = ability !== null && CEFRS.indexOf(q.cefr) <= CEFRS.indexOf(ability)
      s = recordAnswer(s, q, ok)
    }
    return { result: resultOf(s), asked, levels, s }
  }
  it.each(CEFRS)('un candidat de niveau %s est placé à %s', (lvl) => {
    for (const seed of [1, 2, 3]) expect(sit(lvl, seed).result).toBe(lvl)
  })
  it('départ en B1 ; jamais deux fois la même phrase ; au plus 12 questions', () => {
    const r = sit('B2'); expect(r.levels[0]).toBe('B1'); expect(new Set(r.asked).size).toBe(r.asked.length); expect(r.asked.length).toBeLessThanOrEqual(PLACEMENT_MAX)
  })
  it('tout « je n’ai pas compris » : A1, test arrêté tôt (pas de torture)', () => {
    const r = sit(null); expect(r.result).toBe('A1'); expect(r.asked.length).toBeLessThanOrEqual(5)
  })
  it('les mauvais choix viennent du même niveau que la phrase', () => {
    const s = startPlacement(); const q = nextQuestion(s, bank, Math.random)
    const sameLevel = new Set(bank.get(q.cefr)!.map((p) => p.fr))
    for (const o of q.options) expect(sameLevel.has(o)).toBe(true)
  })
  it('à l’aveugle (réponses au hasard, 4 choix), on dépasse rarement A2', () => {
    let hi = 0, n = 400
    for (let seed = 1; seed <= n; seed++) {
      let s = startPlacement(); let r = seed * 7919; const rng = () => ((r = (r * 16807) % 2147483647) / 2147483647)
      while (!s.done) { const q = nextQuestion(s, bank, rng); s = recordAnswer(s, q, rng() < 0.25) }
      if (CEFRS.indexOf(resultOf(s)) >= 2) hi++
    }
    expect(hi / n).toBeLessThan(0.08)
  })
  it('un niveau demande trois réussites, pas deux', () => {
    const s = startPlacement(); s.right = [0, 0, 2, 0, 0, 0]; expect(resultOf(s)).toBe('A1')
    s.right = [0, 0, 3, 0, 0, 0]; expect(resultOf(s)).toBe('B1')
  })
  it('l’aide de départ suit le niveau : guidé en A, indices en B, libre en C', () => {
    expect([aidFor('A1'), aidFor('A2'), aidFor('B1'), aidFor('B2'), aidFor('C1'), aidFor('C2')]).toEqual(['A0', 'A0', 'A1', 'A1', 'A2', 'A2'])
  })
})
