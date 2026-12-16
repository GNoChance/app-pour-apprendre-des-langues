import type { Cefr, Lang, Scenario } from './types'
import { assertUniqueIds, validateScenario } from './validate'

const files = import.meta.glob('./*.json', { eager: true, import: 'default' })

let cache: Scenario[] | undefined

export function listScenarios(): Scenario[] {
  if (cache) return cache
  const all = Object.entries(files).map(([path, data]) => {
    try {
      return validateScenario(data)
    } catch (e) {
      throw new Error(`${path} : ${(e as Error).message}`)
    }
  })
  assertUniqueIds(all)
  cache = all.sort((a, b) => a.order - b.order)
  return cache
}

export function findPhrase(id: string) {
  for (const s of listScenarios()) for (const list of Object.values(s.variants)) {
    const p = list.find((x) => x.id === id)
    if (p) return p
  }
  return undefined
}

export const scenariosFor = (lang: Lang): Scenario[] => listScenarios().filter((s) => s.lang === lang)
export const scenariosAt = (lang: Lang, cefr: Cefr): Scenario[] => scenariosFor(lang).filter((s) => s.cefr === cefr)
