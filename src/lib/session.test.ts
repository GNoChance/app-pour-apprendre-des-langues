import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { comboAfter, scoreStep, startSession } from './session'
import { getLevel, setLevel } from './progress'
import { db } from './db'
import { validateScenario } from '../content/validate'
import airport from '../content/airport.json'

const none = { hint: false, unknown: false, repeated: false }

describe('scoreStep', () => {
  it('sans aide = 20 XP et good', () => expect(scoreStep({ ...none }, false)).toEqual({ rating: 'good', xp: 20 }))
  it('indice = 10 XP et again', () => expect(scoreStep({ ...none, hint: true }, false)).toEqual({ rating: 'again', xp: 10 }))
  it('« je ne sais pas » = 0 XP et again', () => expect(scoreStep({ ...none, unknown: true }, false)).toEqual({ rating: 'again', xp: 0 }))
  it('facile = easy', () => expect(scoreStep({ ...none }, true).rating).toBe('easy'))
})

describe('comboAfter', () => {
  it('monte sur good et easy', () => { expect(comboAfter(2, 'good')).toBe(3); expect(comboAfter(0, 'easy')).toBe(1) })
  it('retombe à 0 sur hard ou again', () => { expect(comboAfter(5, 'hard')).toBe(0); expect(comboAfter(5, 'again')).toBe(0) })
})

describe('startSession', () => {
  const sc = validateScenario(JSON.parse(JSON.stringify(airport)))
  it('A0 donne la phrase (mode give), A1 des indices, A2 libre', () => {
    expect(startSession(sc, 'A0').every((s) => s.mode === 'give')).toBe(true)
    expect(startSession(sc, 'A1').every((s) => s.mode === 'hint')).toBe(true)
    expect(startSession(sc, 'A2').every((s) => s.mode === 'free')).toBe(true)
  })
  it('une session = 10 étapes', () => expect(startSession(sc, 'A0')).toHaveLength(10))
})

describe('niveau', () => {
  beforeEach(async () => { await db.meta.clear() })
  it('vaut A0 par défaut puis garde le choix', async () => {
    expect(await getLevel()).toBe('A0')
    await setLevel('A2')
    expect(await getLevel()).toBe('A2')
  })
})

import { hintAvailable } from './session'
describe('hintAvailable', () => {
  const p = (hint: string) => ({ en: '', fr: '', id: 'x', audio: '', vocab: [], hint })
  it('vrai seulement en mode hint avec un indice non vide', () => {
    expect(hintAvailable({ mode: 'hint', phrase: p("I'd like …") })).toBe(true)
    expect(hintAvailable({ mode: 'hint', phrase: p('') })).toBe(false)
    expect(hintAvailable({ mode: 'free', phrase: p('abc') })).toBe(false)
    expect(hintAvailable({ mode: 'give', phrase: p('abc') })).toBe(false)
  })
})
describe('niveau corrompu', () => {
  it('retombe sur A0 si la valeur stockée est inconnue', async () => {
    await db.meta.put({ key: 'level', value: 'B1' })
    expect(await getLevel()).toBe('A0')
  })
})
