import type { Phrase } from '../content/types'

export type PlayResult = 'mp3' | 'tts' | 'none'

let unlocked = false

/** À appeler au premier tap : iOS refuse l'audio avant un geste de l'utilisateur. */
export function unlockAudio(): void {
  if (unlocked) return
  unlocked = true
  try {
    const a = new Audio()
    a.muted = true
    void a.play()?.catch(() => {})
  } catch {
    /* sans effet */
  }
}

export async function playPhrase(phrase: Phrase, opts: { rate?: number } = {}): Promise<PlayResult> {
  const rate = opts.rate ?? 1
  try {
    const a = new Audio(`/audio/${phrase.audio}`)
    a.playbackRate = rate
    await a.play()
    return 'mp3'
  } catch {
    /* repli sur la synthèse */
  }
  try {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return 'none'
    const u = new SpeechSynthesisUtterance(phrase.en)
    u.lang = 'en-US'
    u.rate = rate
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
    return 'tts'
  } catch {
    return 'none'
  }
}
