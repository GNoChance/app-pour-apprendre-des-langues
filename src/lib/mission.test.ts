import { describe, expect, it } from 'vitest'
import { validateScenario } from '../content/validate'
import { bossMission, startMission } from './mission'

const sc = (id: string, n = 12, first: 'other' | 'me' = 'other') => validateScenario({
  id, title: id, lang: 'en', first,
  phrases: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, en: `en ${id} ${i}`, fr: `fr ${id} ${i}`, audio: `${id}-${i}.mp3`, hint: 'h', vocab: [] })),
})
const seeded = () => { let r = 7; return () => ((r = (r * 16807) % 2147483647) / 2147483647) }

describe('startMission', () => {
  const s = sc('a')
  const steps = startMission(s, 'A1', seeded())
  it('toutes les répliques, dans l’ordre', () => expect(steps.map((x) => x.phrase.id)).toEqual(s.variants.A1.map((p) => p.id)))
  it('mes répliques suivent le niveau d’aide, sans choix', () => {
    for (const x of steps.filter((y) => y.role === 'me')) { expect(x.mode).toBe('hint'); expect(x.options).toEqual([]); expect(x.answerIndex).toBe(-1) }
  })
  it('répliques du personnage : 3 sens distincts de la scène, dont le bon', () => {
    const frs = new Set(s.variants.A0.filter((p) => p.role === 'other').map((p) => p.fr))
    for (const x of steps.filter((y) => y.role === 'other')) {
      expect(new Set(x.options).size).toBe(3); expect(x.options[x.answerIndex]).toBe(x.phrase.fr)
      for (const o of x.options) expect(frs.has(o)).toBe(true)
    }
  })
  it('scène où je parle en premier : la première étape est la mienne', () => expect(startMission(sc('b', 4, 'me'), 'A0')[0].role).toBe('me'))
  it('les compteurs d’aide ne sont pas partagés entre étapes', () => { steps[0].used.unknown = true; expect(steps[1].used.unknown).toBe(false) })
})

describe('bossMission', () => {
  const scenes = [sc('a'), sc('b'), sc('c', 12, 'me')]
  const steps = bossMission(scenes, seeded())
  it('5 échanges : le personnage puis moi, adjacents dans la même scène, sans doublon', () => {
    expect(steps).toHaveLength(10)
    expect(new Set(steps.map((x) => x.phrase.id)).size).toBe(10)
    for (let i = 0; i < 10; i += 2) {
      const [o, m] = [steps[i], steps[i + 1]]
      expect([o.role, m.role]).toEqual(['other', 'me'])
      const [sa, na] = o.phrase.id.split('-'), [sb, nb] = m.phrase.id.split('-')
      expect(sb).toBe(sa); expect(Number(nb)).toBe(Number(na) + 1)
      expect(m.mode).toBe('free'); expect(o.options).toHaveLength(3)
    }
  })
  it('moins de 5 échanges disponibles : on les prend tous', () => expect(bossMission([sc('d', 4)], seeded())).toHaveLength(4))
})
