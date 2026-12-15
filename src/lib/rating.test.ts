import { describe, expect, it } from 'vitest'
import { ratePhrase } from './rating'

const base = { usedHint: false, unknown: false, repeated: false, easy: false }

describe('ratePhrase (règles du spec)', () => {
  it('« je ne sais pas » = again', () => expect(ratePhrase({ ...base, unknown: true })).toBe('again'))
  it('indice utilisé = again', () => expect(ratePhrase({ ...base, usedHint: true })).toBe('again'))
  it('répéter = hard', () => expect(ratePhrase({ ...base, repeated: true })).toBe('hard'))
  it('réussi sans aide = good', () => expect(ratePhrase(base)).toBe('good'))
  it('facile = easy', () => expect(ratePhrase({ ...base, easy: true })).toBe('easy'))
  it('indice prime sur répéter', () => expect(ratePhrase({ ...base, usedHint: true, repeated: true })).toBe('again'))
})
