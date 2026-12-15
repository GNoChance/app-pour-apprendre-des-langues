import { LANG_INFO, type Phrase } from '../content/types'

export type PlayResult = 'mp3' | 'tts' | 'none'

let unlocked = false
let current: HTMLAudioElement | undefined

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
  try {
    // iOS n'autorise la synthèse vocale qu'après un premier énoncé lancé pendant un geste.
    if (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') speechSynthesis.speak(new SpeechSynthesisUtterance(''))
  } catch {
    /* sans effet */
  }
}

export async function playPhrase(phrase: Phrase, opts: { rate?: number } = {}): Promise<PlayResult> {
  const rate = opts.rate ?? 1
  if (phrase.audio) try {
    current?.pause()
    const a = new Audio(`/audio/${phrase.audio}`)
    current = a
    a.playbackRate = rate
    await a.play()
    return 'mp3'
  } catch {
    /* repli sur la synthèse */
  }
  try {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return 'none'
    const u = new SpeechSynthesisUtterance(phrase.en)
    u.lang = LANG_INFO[phrase.lang ?? 'en'].tts
    u.rate = rate
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
    return 'tts'
  } catch {
    return 'none'
  }
}

/** Précharge les MP3 (via le service worker, qui gère les requêtes Range d'iOS) pour le hors-ligne. */
export async function warmAudio(files: string[]): Promise<number> {
  let ok = 0
  for (const f of files) {
    try {
      const r = await fetch(`/audio/${f}`)
      if (r.ok) ok++
    } catch {
      /* hors-ligne : on réessaiera plus tard */
    }
  }
  return ok
}
