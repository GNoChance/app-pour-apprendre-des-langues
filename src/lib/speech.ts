export const MATCH_THRESHOLD = 0.75

import { LANG_INFO, type Lang } from '../content/types'

const words = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/['’]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter(Boolean)

/** Part de mots attendus retrouvés (chaque mot compté une fois), rapportée à la plus longue des deux phrases. */
export function similarity(expected: string, heard: string, chars = false): number {
  const split = (s: string) => (chars ? [...words(s).join('')] : words(s))
  const e = split(expected), h = split(heard)
  if (!e.length || !h.length) return 0
  const pool = [...h]
  let hit = 0
  for (const w of e) {
    const i = pool.indexOf(w)
    if (i >= 0) { hit++; pool.splice(i, 1) }
  }
  return hit / Math.max(e.length, h.length)
}

type Rec = {
  lang: string; interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void; stop(): void
}
type RecCtor = new () => Rec

const ctor = (): RecCtor | undefined => {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const speechSupported = (): boolean => !!ctor()

/** Écoute une phrase en anglais. Rejette avec « unsupported », « no-speech » ou le code d'erreur du navigateur. */
export function listenOnce(lang: Lang = 'en'): Promise<string> {
  const C = ctor()
  if (!C) return Promise.reject(new Error('unsupported'))
  return new Promise((resolve, reject) => {
    const r = new C()
    let done = false
    const finish = (fn: () => void) => { if (!done) { done = true; fn() } }
    r.lang = LANG_INFO[lang].tts
    r.interimResults = false
    r.onresult = (e) => finish(() => resolve(e.results[0][0].transcript))
    r.onerror = (e) => finish(() => reject(new Error(e.error)))
    r.onend = () => finish(() => reject(new Error('no-speech')))
    try { r.start() } catch (e) { finish(() => reject(e as Error)) }
  })
}
