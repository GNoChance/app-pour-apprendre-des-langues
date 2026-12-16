import type { Phrase } from '../content/types'
import { ratePhrase, type Rating } from './rating'

export type Mode = 'give' | 'hint' | 'free'
export type Used = { hint: boolean; unknown: boolean; repeated: boolean }
export type StepState = { phrase: Phrase; mode: Mode; used: Used }

export function scoreStep(used: Used, easy: boolean): { rating: Rating; xp: number } {
  const rating = ratePhrase({ usedHint: used.hint, unknown: used.unknown, repeated: used.repeated, easy })
  const xp = used.unknown ? 0 : used.hint ? 10 : 20
  return { rating, xp }
}

export function comboAfter(prev: number, rating: Rating): number {
  return rating === 'good' || rating === 'easy' ? prev + 1 : 0
}

/** L'indice n'existe qu'en mode « hint » et s'il y a un texte à montrer. */
export function hintAvailable(step: Pick<StepState, 'mode' | 'phrase'>): boolean {
  return step.mode === 'hint' && step.phrase.hint.trim() !== ''
}
