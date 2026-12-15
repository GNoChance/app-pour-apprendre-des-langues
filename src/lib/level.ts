import { LEVELS, type Lang, type Level, type Phrase } from '../content/types'
import { langKey } from './progress'
import { db } from './db'
import { shuffle, type Rng } from './rand'

export type Run = { level: Level; clean: number; total: number }

const ratio = (r: Run) => (r.total === 0 ? 0 : r.clean / r.total)

/** Règles du design : > 80 % sans aide sur 3 sessions = monte ; < 50 % sur 2 sessions = descend. */
export function nextLevel(history: Run[], current: Level): Level {
  const same = history.filter((r) => r.level === current)
  const i = LEVELS.indexOf(current)
  const last3 = same.slice(-3)
  if (last3.length === 3 && last3.every((r) => ratio(r) > 0.8)) return LEVELS[Math.min(i + 1, LEVELS.length - 1)]
  const last2 = same.slice(-2)
  if (last2.length === 2 && last2.every((r) => ratio(r) < 0.5)) return LEVELS[Math.max(i - 1, 0)]
  return current
}

export async function getHistory(lang: Lang = 'en'): Promise<Run[]> {
  const v = (await db.meta.get(langKey('history', lang)))?.value
  return Array.isArray(v) ? (v as Run[]) : []
}

export async function recordRun(run: Run, lang: Lang = 'en'): Promise<void> {
  const h = [...(await getHistory(lang)), run].slice(-5)
  await db.meta.put({ key: langKey('history', lang), value: h })
}

export type PlacementItem = { phrase: Phrase; options: string[]; answerIndex: number }

export const PLACEMENT_SIZE = 8

/** Écoute puis choix du sens (3 traductions françaises) ; les distractors viennent d'autres phrases. */
export function buildPlacement(phrases: Phrase[], rng: Rng = Math.random): PlacementItem[] {
  const pool = shuffle(phrases, rng)
  const chosen = pool.slice(0, PLACEMENT_SIZE)
  return chosen.map((phrase) => {
    const frs = [...new Set(pool.map((p) => p.fr))].filter((fr) => fr !== phrase.fr)
    const others = shuffle(frs, rng).slice(0, 2)
    const options = shuffle([phrase.fr, ...others], rng)
    return { phrase, options, answerIndex: options.indexOf(phrase.fr) }
  })
}

export function levelFromPlacement(correct: number, total: number): Level {
  if (total === 0) return 'A0'
  const r = correct / total
  return r < 0.4 ? 'A0' : r < 0.75 ? 'A1' : 'A2'
}
