import type { Level, Phrase, Scenario } from '../content/types'
import { ratePhrase, type Rating } from './rating'

export type Mode = 'give' | 'hint' | 'free'
export type Used = { hint: boolean; unknown: boolean; repeated: boolean }
export type StepState = { phrase: Phrase; mode: Mode; used: Used }

export const STEPS_PER_SESSION = 10
const MODE: Record<Level, Mode> = { A0: 'give', A1: 'hint', A2: 'free' }

export function scoreStep(used: Used, easy: boolean): { rating: Rating; xp: number } {
  const rating = ratePhrase({ usedHint: used.hint, unknown: used.unknown, repeated: used.repeated, easy })
  const xp = used.unknown ? 0 : used.hint ? 10 : 20
  return { rating, xp }
}

export function comboAfter(prev: number, rating: Rating): number {
  return rating === 'good' || rating === 'easy' ? prev + 1 : 0
}

export function startSession(scenario: Scenario, level: Level): StepState[] {
  return scenario.variants[level].slice(0, STEPS_PER_SESSION).map((phrase) => ({
    phrase,
    mode: MODE[level],
    used: { hint: false, unknown: false, repeated: false },
  }))
}

/** L'indice n'existe qu'en mode « hint » et s'il y a un texte à montrer. */
export function hintAvailable(step: Pick<StepState, 'mode' | 'phrase'>): boolean {
  return step.mode === 'hint' && step.phrase.hint.trim() !== ''
}
