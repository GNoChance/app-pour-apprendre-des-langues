import { LEVELS, type Phrase, type Scenario } from './types'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function str(o: Record<string, unknown>, key: string, where: string, allowEmpty = false): string {
  const v = o[key]
  if (typeof v !== 'string' || (!allowEmpty && v.trim() === '')) throw new Error(`${where}.${key} manquant ou vide`)
  return v
}

function phrase(raw: unknown, where: string): Phrase {
  if (!isObj(raw)) throw new Error(`${where} n'est pas un objet`)
  const vocab = raw.vocab
  if (!Array.isArray(vocab) || vocab.some((x) => typeof x !== 'string')) throw new Error(`${where}.vocab doit être une liste de textes`)
  return {
    id: str(raw, 'id', where),
    en: str(raw, 'en', where),
    fr: str(raw, 'fr', where),
    audio: str(raw, 'audio', where),
    hint: str(raw, 'hint', where, true),
    vocab: vocab as string[],
  }
}

export function validateScenario(data: unknown): Scenario {
  if (!isObj(data)) throw new Error('scénario invalide : objet attendu')
  const id = str(data, 'id', 'scenario')
  const title = str(data, 'title', 'scenario')
  if (data.lang !== 'en') throw new Error('scenario.lang doit valoir "en"')
  if (!isObj(data.variants)) throw new Error('scenario.variants manquant')
  const variants = {} as Scenario['variants']
  for (const lvl of LEVELS) {
    const list = data.variants[lvl]
    if (!Array.isArray(list) || list.length === 0) throw new Error(`variants.${lvl} manquante ou vide`)
    const phrases = list.map((p, i) => phrase(p, `variants.${lvl}[${i}]`))
    const seen = new Set<string>()
    for (const p of phrases) {
      if (seen.has(p.id)) throw new Error(`variants.${lvl} : id dupliqué « ${p.id} »`)
      seen.add(p.id)
    }
    variants[lvl] = phrases
  }
  return { id, title, lang: 'en', variants }
}
