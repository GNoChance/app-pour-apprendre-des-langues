export type Lang = 'en' | 'it' | 'es'
export const LANGS: Lang[] = ['en', 'it', 'es']
export const LANG_INFO: Record<Lang, { name: string; flag: string; tts: string; voice: string; prompt: string }> = {
  en: { name: 'Anglais', flag: '🇬🇧', tts: 'en-US', voice: 'en-US-AriaNeural', prompt: 'anglais' },
  it: { name: 'Italien', flag: '🇮🇹', tts: 'it-IT', voice: 'it-IT-ElsaNeural', prompt: 'italien' },
  es: { name: 'Espagnol', flag: '🇪🇸', tts: 'es-ES', voice: 'es-ES-ElviraNeural', prompt: 'espagnol' },
}

export type Level = 'A0' | 'A1' | 'A2'
export const LEVELS: Level[] = ['A0', 'A1', 'A2']

/** `en` = le texte dans la langue apprise (nom historique : l'appli a d'abord été écrite pour l'anglais). */
export type Phrase = {
  id: string
  lang?: Lang
  en: string
  fr: string
  audio: string
  hint: string
  vocab: string[]
}

export type Scenario = {
  id: string
  title: string
  lang: Lang
  icon: string
  order: number
  variants: Record<Level, Phrase[]>
}
