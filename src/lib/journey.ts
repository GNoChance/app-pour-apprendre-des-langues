import { CEFRS, type Cefr, type Lang, type Scenario } from '../content/types'
import { db } from './db'
import { shuffle, type Rng } from './rand'
import type { StepState } from './session'

export const STAMP_THRESHOLD = 0.8
export const BOSS_ID = 'boss'
export const BOSS_STEPS = 10
export const bossId = (lang: Lang = 'en') => (lang === 'en' ? BOSS_ID : `${BOSS_ID}-${lang}`)

/** A1 garde les anciens ids (tampons existants) ; les autres : `boss-b1`, `boss-it-b1`… */
export const bossIdAt = (lang: Lang, cefr: Cefr = 'A1') => (cefr === 'A1' ? bossId(lang) : lang === 'en' ? `${BOSS_ID}-${cefr.toLowerCase()}` : `${BOSS_ID}-${lang}-${cefr.toLowerCase()}`)

/** Niveau d'un id de boss (`boss-it-b1` → B1 ; `boss`, `boss-it` → A1). */
export const bossCefr = (id: string): Cefr => {
  const m = /-([abc][12])$/.exec(id)
  return m ? (m[1].toUpperCase() as Cefr) : 'A1'
}

/** Niveau CECR après tamponnage : on monte d'un cran quand tous les scénarios du niveau ET son boss sont tamponnés. */
export function cefrAfter(cefr: Cefr, scenarios: Scenario[], stamps: string[], lang: Lang): Cefr {
  const i = CEFRS.indexOf(cefr)
  const done = scenarios.length > 0 && scenarios.every((s) => stamps.includes(s.id)) && stamps.includes(bossIdAt(lang, cefr))
  return done ? CEFRS[Math.min(i + 1, CEFRS.length - 1)] : cefr
}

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
