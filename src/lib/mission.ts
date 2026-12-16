import type { Level, Phrase, Role, Scenario } from '../content/types'
import { shuffle, type Rng } from './rand'
import type { Mode, StepState } from './session'

/** Une étape de la scène. `options`/`answerIndex` ne servent qu'aux répliques du personnage (choisir le sens). */
export type MissionStep = StepState & { role: Role; options: string[]; answerIndex: number }

export const BOSS_EXCHANGES = 5
const MODE: Record<Level, Mode> = { A0: 'give', A1: 'hint', A2: 'free' }

function step(phrase: Phrase, mode: Mode, scene: Phrase[], rng: Rng): MissionStep {
  const role = phrase.role ?? 'me'
  const base = { phrase, mode, role, used: { hint: false, unknown: false, repeated: false } }
  if (role === 'me') return { ...base, options: [], answerIndex: -1 }
  // Leurres pris dans la même scène (les autres répliques du personnage) : plausibles.
  const others = [...new Set(scene.filter((p) => p.role === 'other').map((p) => p.fr))].filter((fr) => fr !== phrase.fr)
  const options = shuffle([phrase.fr, ...shuffle(others, rng).slice(0, 2)], rng)
  return { ...base, options, answerIndex: options.indexOf(phrase.fr) }
}

/** La scène entière, dans l'ordre. */
export function startMission(sc: Scenario, level: Level, rng: Rng = Math.random): MissionStep[] {
  const lines = sc.variants[level]
  return lines.map((p) => step(p, MODE[level], lines, rng))
}

/** Boss : des échanges (réplique du personnage + ma réponse) tirés de plusieurs scènes. */
export function bossMission(scenarios: Scenario[], rng: Rng = Math.random): MissionStep[] {
  const pairs = scenarios.flatMap((s) => {
    const lines = s.variants.A2
    return lines.slice(0, -1).flatMap((p, i) => (p.role === 'other' && lines[i + 1].role === 'me' ? [{ lines, pair: [p, lines[i + 1]] }] : []))
  })
  return shuffle(pairs, rng).slice(0, BOSS_EXCHANGES).flatMap(({ lines, pair }) => pair.map((p) => step(p, 'free', lines, rng)))
}
