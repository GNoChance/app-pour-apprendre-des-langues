import { describe, expect, it } from 'vitest'
import airport from './airport.json'
import { validateScenario } from './validate'
import { listScenarios } from './index'

const clone = () => JSON.parse(JSON.stringify(airport))

describe('transcription', () => {
  const ja = () => ({ id: 'ja-market', title: 'Au marché', lang: 'ja', icon: '🛒', order: 10, cefr: 'A2', phrases: [{ id: 'ja-market-01', en: 'いくらですか。', fr: 'Combien ça coûte ?', audio: 'ja-market-01.mp3', hint: 'いくら…', vocab: ['いくら'], rom: 'Ikura desu ka.' }] })
  it('une langue non latine exige « rom » sur chaque phrase', () => {
    expect(validateScenario(ja()).variants.A0[0].rom).toBe('Ikura desu ka.')
    const d = ja(); delete (d.phrases[0] as { rom?: string }).rom
    expect(() => validateScenario(d)).toThrow(/rom/)
  })
  it('une langue latine n’en a pas besoin', () => { expect(validateScenario(clone()).variants.A0[0].rom).toBeUndefined() })
})

describe('niveaux CECR', () => {
  const nouveau = () => ({ id: 'market', title: 'Au marché', lang: 'en', icon: '🛒', order: 10, cefr: 'A2', phrases: [{ id: 'market-01', en: 'How much is it?', fr: 'Combien ça coûte ?', audio: 'market-01.mp3', hint: 'How much…', vocab: ['much'] }] })
  it('un scénario sans cefr est A1 (les 5 voyages d’origine)', () => { expect(validateScenario(clone()).cefr).toBe('A1') })
  it('le nouveau format « phrases » sert les trois niveaux d’aide', () => {
    const s = validateScenario(nouveau())
    expect(s.cefr).toBe('A2')
    for (const l of ['A0', 'A1', 'A2'] as const) expect(s.variants[l].map((p) => p.id)).toEqual(['market-01'])
  })
  it('rejette un cefr inconnu, ou une liste « phrases » vide', () => {
    expect(() => validateScenario({ ...nouveau(), cefr: 'D1' })).toThrow(/cefr/)
    expect(() => validateScenario({ ...nouveau(), phrases: [] })).toThrow(/phrases/)
  })
  it('rejette un id de scénario réservé (boss, ai-, extra:)', () => {
    expect(() => validateScenario({ ...nouveau(), id: 'boss-x' })).toThrow(/réservé/)
  })
})

describe('validateScenario', () => {
  it('accepte le scénario Aéroport avec 3 variantes non vides', () => {
    const s = validateScenario(clone())
    expect(s.id).toBe('airport')
    for (const lvl of ['A0', 'A1', 'A2'] as const) expect(s.variants[lvl].length).toBeGreaterThanOrEqual(10)
  })
  it('rejette une variante A1 manquante', () => {
    const d = clone(); delete d.variants.A1
    expect(() => validateScenario(d)).toThrow(/variants\.A1/)
  })
  it('rejette une phrase sans audio', () => {
    const d = clone(); delete d.variants.A0[0].audio
    expect(() => validateScenario(d)).toThrow(/audio/)
  })
  it('rejette des ids de phrases dupliqués dans une variante', () => {
    const d = clone(); d.variants.A2[1].id = d.variants.A2[0].id
    expect(() => validateScenario(d)).toThrow(/dupliqu/)
  })
  it('rejette une entrée qui n\'est pas un objet', () => {
    expect(() => validateScenario(null)).toThrow()
  })
  it('contient les phrases clés du spec', () => {
    const en = validateScenario(clone()).variants.A0.map((p) => p.en)
    expect(en).toContain('Window or aisle?')
    expect(en).toContain("I'd like a window seat.")
  })
})

describe('listScenarios', () => {
  it('charge et valide tous les scénarios', () => {
    expect(listScenarios().map((s) => s.id)).toContain('airport')
  })
})

import { assertUniqueIds } from './validate'
describe('assertUniqueIds (entre scénarios)', () => {
  const sc = () => validateScenario(clone())
  it('accepte des scénarios aux ids distincts', () => {
    const a = sc(); const b = { ...sc(), id: 'autre' }
    for (const l of ['A0', 'A1', 'A2'] as const) b.variants[l] = b.variants[l].map((p) => ({ ...p, id: p.id.replace('airport', 'autre') }))
    expect(() => assertUniqueIds([a, b])).not.toThrow()
  })
  it('refuse deux scénarios qui partagent un id de phrase', () => {
    expect(() => assertUniqueIds([sc(), { ...sc(), id: 'copie' }])).toThrow(/dupliqu/)
  })
})

describe('métadonnées d\'affichage', () => {
  it('icon et order ont des valeurs par défaut', () => {
    const d = clone(); delete d.icon; delete d.order
    const s = validateScenario(d)
    expect(typeof s.icon).toBe('string')
    expect(typeof s.order).toBe('number')
  })
})

describe('langues', () => {
  it('refuse une langue inconnue', () => {
    const d = clone(); d.lang = 'de'
    expect(() => validateScenario(d)).toThrow(/lang/)
  })
  it('accepte it et es, et marque chaque phrase avec sa langue', () => {
    const d = clone(); d.lang = 'it'; d.id = 'it-airport'
    const s = validateScenario(d)
    expect(s.lang).toBe('it')
    expect(s.variants.A0[0].lang).toBe('it')
  })
  it('exige un id préfixé par la langue hors anglais (pas de collision)', () => {
    const d = clone(); d.lang = 'es'
    expect(() => validateScenario(d)).toThrow(/préfix/)
  })
})

describe('rôles de la scène', () => {
  const p = (n: number) => ({ id: `r-${n}`, en: `t${n}`, fr: `f${n}`, audio: `r-${n}.mp3`, hint: 'h', vocab: [] })
  const base = { id: 'r', title: 'R', lang: 'en', phrases: [p(1), p(2), p(3)] }
  const roles = (d: unknown) => validateScenario(d).variants.A0.map((x) => x.role)
  it('le personnage commence par défaut, puis on alterne', () => expect(roles(base)).toEqual(['other', 'me', 'other']))
  it('first:"me" : le joueur commence', () => expect(roles({ ...base, first: 'me' })).toEqual(['me', 'other', 'me']))
  it('first inconnu : refusé', () => expect(() => validateScenario({ ...base, first: 'x' })).toThrow(/first/))
  it('ancien format : mêmes règles sur les trois variantes', () => {
    const list = [p(1), p(2)]
    const sc = validateScenario({ id: 'r', title: 'R', lang: 'en', first: 'me', variants: { A0: list, A1: list, A2: list } })
    for (const l of [sc.variants.A0, sc.variants.A1, sc.variants.A2]) expect(l.map((x) => x.role)).toEqual(['me', 'other'])
  })
})
