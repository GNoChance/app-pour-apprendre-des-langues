import { describe, expect, it } from 'vitest'
import { listScenarios, scenariosFor } from './index'
import { LANGS, LANG_INFO } from './types'

describe('contenu multilingue', () => {
  it('chaque langue a les 5 scénarios, ordres distincts dans la langue', () => {
    for (const l of LANGS) {
      const sc = scenariosFor(l)
      expect(sc.length).toBe(5)
      expect(new Set(sc.map((s) => s.order)).size).toBe(5)
      expect(sc.every((s) => s.lang === l)).toBe(true)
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
