import { LANG_INFO, type Phrase } from '../content/types'

export type PlayResult = 'mp3' | 'tts' | 'none'

let unlocked = false
/** Un seul lecteur : une fois lancé pendant un geste, iOS le laisse enchaîner les phrases tout seul. */
let player: HTMLAudioElement | undefined
let turn = 0
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='

/** À appeler au premier tap : iOS refuse l'audio avant un geste de l'utilisateur. */
export function unlockAudio(): void {
  if (unlocked) return
  unlocked = true
  try {
    player ??= new Audio()
    player.src = SILENCE
    void player.play()?.catch(() => {})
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
  const mine = ++turn
  if (phrase.audio) try {
    player ??= new Audio()
    player.pause()
    player.src = `/audio/${phrase.audio}`
    player.playbackRate = rate
    await player.play()
    return 'mp3'
  } catch {
    // Interrompue par la phrase suivante : surtout ne pas la redire avec la synthèse.
    if (mine !== turn) return 'none'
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

/** Coupe la voix (on quitte la scène). */
export function stopAudio(): void {
  turn++
  player?.pause()
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel?.()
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
