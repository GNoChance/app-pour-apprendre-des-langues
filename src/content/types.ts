export type Lang = 'en' | 'it' | 'es'
export const LANGS: Lang[] = ['en', 'it', 'es']
export const LANG_INFO: Record<Lang, { name: string; flag: string; tts: string; voice: string; prompt: string }> = {
  en: { name: 'Anglais', flag: '🇬🇧', tts: 'en-US', voice: 'en-US-AriaNeural', prompt: 'anglais' },
  it: { name: 'Italien', flag: '🇮🇹', tts: 'it-IT', voice: 'it-IT-ElsaNeural', prompt: 'italien' },
  es: { name: 'Espagnol', flag: '🇪🇸', tts: 'es-ES', voice: 'es-ES-ElviraNeural', prompt: 'espagnol' },
}

/** Niveau d'AIDE (clé `level:<lang>`, valeurs historiques) : A0 = phrase donnée, A1 = indices, A2 = libre. */
export type Level = 'A0' | 'A1' | 'A2'
export const LEVELS: Level[] = ['A0', 'A1', 'A2']
export const AID_LABEL: Record<Level, string> = { A0: 'Guidé', A1: 'Indices', A2: 'Libre' }

/** Niveau de LANGUE (CECR), un par langue (clé `cefr:<lang>`). */
export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export const CEFRS: Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
export const CEFR_LABEL: Record<Cefr, string> = { A1: 'Débutant', A2: 'Élémentaire', B1: 'Intermédiaire', B2: 'Avancé', C1: 'Autonome', C2: 'Bilingue' }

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
  cefr: Cefr
  variants: Record<Level, Phrase[]>
}
