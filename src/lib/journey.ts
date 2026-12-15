import type { Lang, Scenario } from '../content/types'
import { db } from './db'
import { shuffle, type Rng } from './rand'
import type { StepState } from './session'

export const STAMP_THRESHOLD = 0.8
export const BOSS_ID = 'boss'
export const BOSS_STEPS = 10
export const bossId = (lang: Lang = 'en') => (lang === 'en' ? BOSS_ID : `${BOSS_ID}-${lang}`)

export async function getStamps(): Promise<string[]> {
  const v = (await db.meta.get('stamps'))?.value
  return Array.isArray(v) ? (v as string[]) : []
}

/** Enregistre le résultat d'un passage ; renvoie true si un tampon est gagné (nouveau ou déjà acquis). */
export async function completeRun(id: string, clean: number, total: number): Promise<boolean> {
  if (total <= 0 || clean / total < STAMP_THRESHOLD) return false
  const stamps = await getStamps()
  if (!stamps.includes(id)) await db.meta.put({ key: 'stamps', value: [...stamps, id] })
  return true
}

export function isUnlocked(scenarios: Scenario[], stamps: string[], id: string): boolean {
  if (stamps.includes(id)) return true
  const i = scenarios.findIndex((s) => s.id === id)
  if (i <= 0) return i === 0
  return stamps.includes(scenarios[i - 1].id)
}

export function bossUnlocked(scenarios: Scenario[], stamps: string[]): boolean {
  return scenarios.length > 0 && scenarios.every((s) => stamps.includes(s.id))
}

export function buildBoss(scenarios: Scenario[], rng: Rng = Math.random): StepState[] {
  const all = scenarios.flatMap((s) => s.variants.A2)
  return shuffle(all, rng).slice(0, BOSS_STEPS).map((phrase) => ({
    phrase,
    mode: 'free' as const,
    used: { hint: false, unknown: false, repeated: false },
  }))
}
