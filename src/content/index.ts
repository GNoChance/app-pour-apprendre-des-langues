import type { Scenario } from './types'
import { validateScenario } from './validate'

const files = import.meta.glob('./*.json', { eager: true, import: 'default' })

export function listScenarios(): Scenario[] {
  return Object.entries(files).map(([path, data]) => {
    try {
      return validateScenario(data)
    } catch (e) {
      throw new Error(`${path} : ${(e as Error).message}`)
    }
  })
}

export function findPhrase(id: string) {
  for (const s of listScenarios()) for (const list of Object.values(s.variants)) {
    const p = list.find((x) => x.id === id)
    if (p) return p
  }
  return undefined
}
