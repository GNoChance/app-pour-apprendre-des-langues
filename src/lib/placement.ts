import { CEFRS, type Cefr, type Level, type Phrase, type Scenario } from '../content/types'
import { shuffle, type Rng } from './rand'

/** Test de placement adaptatif : un « escalier ». Bonne réponse → question un niveau plus haut ; mauvaise → un niveau plus bas. */
export const PLACEMENT_MAX = 12
/** Réussites nécessaires à un niveau pour le valider (4 choix + 3 réussites : au hasard, on dépasse A2 dans moins de 5 % des cas). */
export const PLACEMENT_WINS = 3
const START = CEFRS.indexOf('B1')

export type PlacementState = { level: number; asked: number; right: number[]; seen: string[]; failsAtA1: number; done: boolean }
export type PlacementQuestion = { phrase: Phrase; cefr: Cefr; options: string[]; answerIndex: number }
export type Bank = Map<Cefr, Phrase[]>

export const startPlacement = (): PlacementState => ({ level: START, asked: 0, right: CEFRS.map(() => 0), seen: [], failsAtA1: 0, done: false })

/** Les phrases de chaque niveau CECR, d'après le niveau de leur scénario. */
export function buildBank(scenarios: Scenario[]): Bank {
  const bank: Bank = new Map(CEFRS.map((c) => [c, [] as Phrase[]]))
  for (const s of scenarios) bank.get(s.cefr)!.push(...s.variants.A0)
  return bank
}

export function nextQuestion(state: PlacementState, bank: Bank, rng: Rng = Math.random): PlacementQuestion {
  const cefr = CEFRS[state.level]
  const pool = bank.get(cefr) ?? []
  if (pool.length === 0) throw new Error(`aucune phrase au niveau ${cefr}`)
  const fresh = pool.filter((p) => !state.seen.includes(p.id))
  const phrase = shuffle(fresh.length ? fresh : pool, rng)[0]
  // Mauvais choix pris au même niveau : plausibles, donc le test ne se gagne pas au flair.
  const others = shuffle([...new Set(pool.map((p) => p.fr))].filter((fr) => fr !== phrase.fr), rng).slice(0, 3)
  const options = shuffle([phrase.fr, ...others], rng)
  return { phrase, cefr, options, answerIndex: options.indexOf(phrase.fr) }
}

export function recordAnswer(state: PlacementState, q: PlacementQuestion, ok: boolean): PlacementState {
  const idx = CEFRS.indexOf(q.cefr)
  const right = [...state.right]
  if (ok) right[idx]++
  const failsAtA1 = idx === 0 ? (ok ? 0 : state.failsAtA1 + 1) : state.failsAtA1
  const asked = state.asked + 1
  return {
    level: Math.max(0, Math.min(CEFRS.length - 1, idx + (ok ? 1 : -1))),
    asked, right, seen: [...state.seen, q.phrase.id], failsAtA1,
    done: asked >= PLACEMENT_MAX || failsAtA1 >= 2,
  }
}

/** Le plus haut niveau réussi au moins trois fois ; A1 sinon. */
export function resultOf(state: PlacementState): Cefr {
  for (let i = CEFRS.length - 1; i >= 0; i--) if (state.right[i] >= PLACEMENT_WINS) return CEFRS[i]
  return 'A1'
}

/** Aide de départ : guidé en A, indices en B, libre en C. */
export const aidFor = (c: Cefr): Level => (c.startsWith('A') ? 'A0' : c.startsWith('B') ? 'A1' : 'A2')
