import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playPhrase, unlockAudio } from './audio'
import type { Phrase } from '../content/types'

const phrase: Phrase = { id: 'airport-05', en: 'Window or aisle?', fr: 'Hublot ou couloir ?', audio: 'airport-05.mp3', hint: '', vocab: [] }

class FakeAudio {
  static fail = false
  static last: FakeAudio
  playbackRate = 1
  paused = false
  pause() { this.paused = true }
  constructor(public src: string) { FakeAudio.last = this }
  play() { return FakeAudio.fail ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve() }
}
class FakeUtterance { lang = ''; rate = 1; constructor(public text: string) {} }

let spoken: FakeUtterance[] = []

beforeEach(() => {
  FakeAudio.fail = false
  spoken = []
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  vi.stubGlobal('speechSynthesis', { cancel: () => {}, speak: (u: FakeUtterance) => spoken.push(u) })
})
afterEach(() => vi.unstubAllGlobals())

describe('lecture sans MP3 et déverrouillage iOS', () => {
  it('amorce la synthèse vocale au premier tap (énoncé vide)', () => {
    unlockAudio()
    expect(spoken).toHaveLength(1)
    expect(spoken[0].text).toBe('')
  })
  it('une phrase sans fichier audio passe directement par la synthèse', async () => {
    const before = FakeAudio.last
    expect(await playPhrase({ ...phrase, audio: '' })).toBe('tts')
    expect(FakeAudio.last).toBe(before)
  })
})

describe('playPhrase', () => {
  it('joue le MP3 et renvoie "mp3"', async () => {
    expect(await playPhrase(phrase)).toBe('mp3')
    expect(FakeAudio.last.src).toBe('/audio/airport-05.mp3')
  })
  it('bascule sur la synthèse en en-US si le MP3 échoue', async () => {
    FakeAudio.fail = true
    expect(await playPhrase(phrase)).toBe('tts')
    expect(spoken[0].lang).toBe('en-US')
    expect(spoken[0].text).toBe('Window or aisle?')
  })
  it('renvoie "none" sans exception si rien n\'est disponible', async () => {
    FakeAudio.fail = true
    vi.stubGlobal('speechSynthesis', undefined)
    await expect(playPhrase(phrase)).resolves.toBe('none')
  })
  it('arrête la lecture précédente avant d\'en lancer une autre', async () => {
    await playPhrase(phrase)
    const first = FakeAudio.last
    await playPhrase({ ...phrase, audio: 'airport-06.mp3' })
    expect(first.paused).toBe(true)
  })
  it('applique la vitesse demandée', async () => {
    await playPhrase(phrase, { rate: 0.8 })
    expect(FakeAudio.last.playbackRate).toBe(0.8)
    FakeAudio.fail = true
    await playPhrase(phrase, { rate: 0.8 })
    expect(spoken[0].rate).toBe(0.8)
  })
})

import { warmAudio } from './audio'
describe('warmAudio', () => {
  it('télécharge chaque MP3 et compte les réussites, sans lever d\'erreur', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error('offline'))
    vi.stubGlobal('fetch', fetchMock)
    expect(await warmAudio(['a.mp3', 'b.mp3'])).toBe(1)
    expect(fetchMock).toHaveBeenCalledWith('/audio/a.mp3')
  })
})

describe('synthèse dans la langue de la phrase', () => {
  it('utilise it-IT pour une phrase italienne', async () => {
    FakeAudio.fail = true
    await playPhrase({ ...phrase, lang: 'it', en: 'Vado a Londra.' })
    expect(spoken.at(-1)!.lang).toBe('it-IT')
  })
})

describe('un seul lecteur (iOS n’autorise la lecture automatique que sur un élément débloqué)', () => {
  beforeEach(() => vi.resetModules())
  const counting = () => {
    const made: FakeAudio[] = []
    class Counted extends FakeAudio { constructor(src = '') { super(src); made.push(this) } }
    vi.stubGlobal('Audio', Counted)
    return made
  }
  it('le déblocage et toutes les lectures réutilisent le même élément ; stopAudio le met en pause', async () => {
    const made = counting()
    const a = await import('./audio')
    a.unlockAudio()
    await a.playPhrase(phrase)
    await a.playPhrase({ ...phrase, audio: 'airport-06.mp3' })
    expect(made).toHaveLength(1)
    expect(made[0].src).toBe('/audio/airport-06.mp3')
    made[0].paused = false; a.stopAudio(); expect(made[0].paused).toBe(true)
  })
  it('une lecture interrompue par la suivante ne déclenche pas la synthèse de l’ancienne phrase', async () => {
    const made = counting()
    const a = await import('./audio')
    let abort!: () => void
    FakeAudio.prototype.play = function () { return new Promise<void>((_, reject) => { abort = () => reject(new Error('AbortError')) }) }
    const first = a.playPhrase(phrase)
    const abortFirst = abort
    FakeAudio.prototype.play = () => Promise.resolve()
    await a.playPhrase({ ...phrase, audio: 'airport-06.mp3' })
    abortFirst()
    expect(await first).toBe('none')
    expect(spoken).toHaveLength(0)
    expect(made).toHaveLength(1)
  })
})
