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
      const mean = (c: 'A2' | 'B1' | 'B2' | 'C1' | 'C2') => { const len = (t: string) => (LANG_INFO[l].chars ? t.replace(/\s/g, '').length : t.split(/\s+/).length); const w = scenariosAt(l, c).flatMap((s) => s.variants.A0.map((p) => len(p.en))); return w.reduce((a, b) => a + b, 0) / w.length }
      for (const s of scenariosFor(l).filter((x) => x.cefr !== 'A1')) expect(s.variants.A0.length, s.id).toBe(12)
      const m = (['A2', 'B1', 'B2', 'C1', 'C2'] as const).map(mean)
      for (let i = 1; i < m.length; i++) expect(m[i], `${l} niveau ${i}`).toBeGreaterThan(m[i - 1])
    }
  })
  it('les 4 scènes A1 autrefois en monologue sont des dialogues : 6 phrases gardées, 6 répliques du personnage', () => {
    const script: Record<string, string> = {
      restaurant: '11 01 12 02 13 03 14 05 15 08 16 09', hotel: '11 01 12 02 13 03 14 04 15 06 16 08',
      transport: '11 01 12 02 13 03 14 04 15 05 16 07', urgence: '11 01 12 03 13 06 14 05 15 02 16 10',
    }
    for (const l of LANGS) for (const [slug, order] of Object.entries(script)) {
      const id = l === 'en' ? slug : `${l}-${slug}`
      const lines = scenariosFor(l).find((s) => s.id === id)!.variants.A0
      expect(lines.map((p) => p.id), id).toEqual(order.split(' ').map((n) => `${id}-${n}`))
      expect(lines.map((p) => p.role), id).toEqual(lines.map((_, i) => (i % 2 ? 'me' : 'other')))
    }
  })
  it('dans une scène, les sens des répliques du personnage sont tous différents (3 choix)', () => {
    for (const s of listScenarios()) { const fr = s.variants.A0.filter((p) => p.role === 'other').map((p) => p.fr); expect(new Set(fr).size, s.id).toBe(fr.length); expect(fr.length, s.id).toBeGreaterThanOrEqual(3) }
  })
  it('toutes les langues ont voix, code de synthèse, drapeau et nom ; codes uniques', () => {
    expect(LANGS.length).toBeGreaterThanOrEqual(18)
    for (const l of LANGS) { const i = LANG_INFO[l]; expect(i.voice.startsWith(i.tts), l).toBe(true); expect(i.flag && i.name && i.prompt, l).toBeTruthy() }
    expect(new Set(LANGS.map((l) => LANG_INFO[l].voice)).size).toBe(LANGS.length)
  })
  it('les langues à écriture non latine exigent une transcription sur chaque phrase', () => {
    for (const l of LANGS.filter((x) => LANG_INFO[x].rom)) for (const s of scenariosFor(l)) for (const p of s.variants.A0) expect(p.rom, p.id).toBeTruthy()
  })
  it('les 3 langues ont une voix et un code de synthèse', () => {
    expect(LANG_INFO.it.tts).toBe('it-IT'); expect(LANG_INFO.es.tts).toBe('es-ES'); expect(LANG_INFO.en.tts).toBe('en-US')
  })
  it('chaque phrase a une traduction et un fichier audio uniques dans l\'appli', () => {
    const audios = listScenarios().flatMap((s) => s.variants.A0.map((p) => p.audio))
    expect(new Set(audios).size).toBe(audios.length)
  })
})
