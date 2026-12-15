import { describe, expect, it } from 'vitest'
import airport from './airport.json'
import { validateScenario } from './validate'
import { listScenarios } from './index'

const clone = () => JSON.parse(JSON.stringify(airport))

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
