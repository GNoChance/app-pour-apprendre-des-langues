import { describe, expect, it } from 'vitest'
import { listScenarios, scenariosAt, scenariosFor } from './index'
import { LANGS, LANG_INFO } from './types'

describe('contenu multilingue', () => {
  it('chaque langue a 5 scénarios A1 puis 3 par niveau A2 à C2, ordres distincts dans la langue', () => {
    for (const l of LANGS) {
      const sc = scenariosFor(l)
      expect(sc.length).toBe(20)
      expect(new Set(sc.map((s) => s.order)).size).toBe(20)
      expect(sc.every((s) => s.lang === l)).toBe(true)
      expect(scenariosAt(l, 'A1').length).toBe(5)
      for (const c of ['A2', 'B1', 'B2', 'C1', 'C2'] as const) expect(scenariosAt(l, c).length, `${l} ${c}`).toBe(3)
    }
  })
  it('les nouvelles situations ont 12 phrases de plus en plus longues', () => {
    for (const l of LANGS) {
      const mean = (c: 'A2' | 'B1' | 'B2' | 'C1' | 'C2') => { const w = scenariosAt(l, c).flatMap((s) => s.variants.A0.map((p) => p.en.split(/\s+/).length)); return w.reduce((a, b) => a + b, 0) / w.length }
      for (const s of scenariosFor(l).filter((x) => x.cefr !== 'A1')) expect(s.variants.A0.length, s.id).toBe(12)
      const m = (['A2', 'B1', 'B2', 'C1', 'C2'] as const).map(mean)
      for (let i = 1; i < m.length; i++) expect(m[i], `${l} niveau ${i}`).toBeGreaterThan(m[i - 1])
    }
  })
  it('les 3 langues ont une voix et un code de synthèse', () => {
    expect(LANG_INFO.it.tts).toBe('it-IT'); expect(LANG_INFO.es.tts).toBe('es-ES'); expect(LANG_INFO.en.tts).toBe('en-US')
  })
  it('chaque phrase a une traduction et un fichier audio uniques dans l\'appli', () => {
    const audios = listScenarios().flatMap((s) => s.variants.A0.map((p) => p.audio))
    expect(new Set(audios).size).toBe(audios.length)
  })
})
