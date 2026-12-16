import langsJson from '../langs.json'

/** Langues apprenables : voir `src/langs.json` (aussi lu par scripts/gen-audio.mjs). Ajouter une langue : une entrée là + 20 JSON + `npm run audio`. */
export type Lang = keyof typeof langsJson
export const LANGS = Object.keys(langsJson) as Lang[]
/** Langues activées par défaut sur un nouvel appareil. */
export const DEFAULT_LANGS: Lang[] = ['en', 'it', 'es']
export const LANG_INFO = langsJson as Record<Lang, { name: string; flag: string; tts: string; voice: string; prompt: string; rom?: boolean; rtl?: boolean; chars?: boolean }>

/** Niveau d'AIDE (clé `level:<lang>`, valeurs historiques) : A0 = phrase donnée, A1 = indices, A2 = libre. */
export type Level = 'A0' | 'A1' | 'A2'
export const LEVELS: Level[] = ['A0', 'A1', 'A2']
export const AID_LABEL: Record<Level, string> = { A0: 'Guidé', A1: 'Indices', A2: 'Libre' }

/** Niveau de LANGUE (CECR), un par langue (clé `cefr:<lang>`). */
export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export const CEFRS: Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
export const CEFR_LABEL: Record<Cefr, string> = { A1: 'Débutant', A2: 'Élémentaire', B1: 'Intermédiaire', B2: 'Avancé', C1: 'Autonome', C2: 'Bilingue' }

/** `en` = le texte dans la langue apprise (nom historique : l'appli a d'abord été écrite pour l'anglais). */
/** Qui dit la réplique dans la scène : le personnage ou le joueur. */
export type Role = 'other' | 'me'

export type Phrase = {
  id: string
  role?: Role
  lang?: Lang
  en: string
  fr: string
  audio: string
  hint: string
  vocab: string[]
  /** Transcription en lettres latines, pour les écritures non latines (japonais, russe, arabe…). */
  rom?: string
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
