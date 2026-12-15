export type Level = 'A0' | 'A1' | 'A2'
export const LEVELS: Level[] = ['A0', 'A1', 'A2']

export type Phrase = {
  id: string
  en: string
  fr: string
  audio: string
  hint: string
  vocab: string[]
}

export type Scenario = {
  id: string
  title: string
  lang: 'en'
  icon: string
  order: number
  variants: Record<Level, Phrase[]>
}
