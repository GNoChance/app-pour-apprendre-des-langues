import { afterEach, describe, expect, it, vi } from 'vitest'
import { similarity, listenOnce, speechSupported, MATCH_THRESHOLD } from './speech'

afterEach(() => vi.unstubAllGlobals())

describe('similarity', () => {
  it('japonais/chinois (sans espaces) : comparaison caractère par caractère', () => {
    expect(similarity('いくらですか', 'いくらですか', true)).toBe(1)
    expect(similarity('いくらですか', 'いくらです', true)).toBeGreaterThan(0.75)
    expect(similarity('いくらですか', 'ありがとう', true)).toBeLessThan(0.3)
    expect(similarity('いくらですか', 'いくらです')).toBe(0)
  })
  it('1 pour une phrase identique, sans tenir compte de la casse ni de la ponctuation', () => {
    expect(similarity("I'd like a window seat.", "i'd like a window seat")).toBe(1)
  })
  it('score partiel quand des mots manquent', () => {
    const s = similarity("I'd like a window seat.", 'window seat')
    expect(s).toBeGreaterThan(0.3)
    expect(s).toBeLessThan(MATCH_THRESHOLD)
  })
  it('0 pour une phrase sans rapport ou vide', () => {
    expect(similarity('Window or aisle?', 'banana')).toBe(0)
    expect(similarity('Window or aisle?', '')).toBe(0)
  })
  it('ne compte pas deux fois un mot répété', () => {
    expect(similarity('thank you', 'you you you you')).toBeLessThan(MATCH_THRESHOLD)
  })
})

class FakeRec {
  static script: (r: FakeRec) => void = () => {}
  lang = ''; interimResults = true
  onresult: ((e: unknown) => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start() { FakeRec.script(this) }
  stop() {}
}

describe('listenOnce', () => {
  it('renvoie la transcription en en-US', async () => {
    let lang = ''
    FakeRec.script = (r) => { lang = r.lang; r.onresult?.({ results: [[{ transcript: 'Window seat' }]] }) }
    vi.stubGlobal('window', { SpeechRecognition: FakeRec })
    expect(await listenOnce()).toBe('Window seat')
    expect(lang).toBe('en-US')
  })
  it('rejette avec le code d\'erreur (micro refusé)', async () => {
    FakeRec.script = (r) => r.onerror?.({ error: 'not-allowed' })
    vi.stubGlobal('window', { webkitSpeechRecognition: FakeRec })
    await expect(listenOnce()).rejects.toThrow(/not-allowed/)
  })
  it('rejette « no-speech » si rien n\'est entendu', async () => {
    FakeRec.script = (r) => r.onend?.()
    vi.stubGlobal('window', { SpeechRecognition: FakeRec })
    await expect(listenOnce()).rejects.toThrow(/no-speech/)
  })
  it('détecte l\'absence de support', async () => {
    vi.stubGlobal('window', {})
    expect(speechSupported()).toBe(false)
    await expect(listenOnce()).rejects.toThrow(/unsupported/)
  })
})

describe('accents et langues', () => {
  it('ignore les accents et la ponctuation espagnole', () => {
    expect(similarity('¿Dónde está la estación?', 'donde esta la estacion')).toBe(1)
  })
  it('compare correctement l\'italien accentué', () => {
    expect(similarity("Dov'è la stazione?", 'dove la stazione')).toBeGreaterThan(0.5)
    expect(similarity('Qual è il gate?', 'qual e il gate')).toBe(1)
  })
  it('écoute dans la langue demandée', async () => {
    let lang = ''
    FakeRec.script = (r) => { lang = r.lang; r.onresult?.({ results: [[{ transcript: 'hola' }]] }) }
    vi.stubGlobal('window', { SpeechRecognition: FakeRec })
    await listenOnce('es')
    expect(lang).toBe('es-ES')
  })
})
