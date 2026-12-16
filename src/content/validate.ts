import { CEFRS, LANGS, LANG_INFO, LEVELS, type Cefr, type Lang, type Phrase, type Role, type Scenario } from './types'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function str(o: Record<string, unknown>, key: string, where: string, allowEmpty = false): string {
  const v = o[key]
  if (typeof v !== 'string' || (!allowEmpty && v.trim() === '')) throw new Error(`${where}.${key} manquant ou vide`)
  return v
}

function phrase(raw: unknown, where: string, lang: Lang): Phrase {
  if (!isObj(raw)) throw new Error(`${where} n'est pas un objet`)
  const vocab = raw.vocab
  if (!Array.isArray(vocab) || vocab.some((x) => typeof x !== 'string')) throw new Error(`${where}.vocab doit être une liste de textes`)
  return {
    id: str(raw, 'id', where),
    lang,
    en: str(raw, 'en', where),
    fr: str(raw, 'fr', where),
    audio: str(raw, 'audio', where),
    hint: str(raw, 'hint', where, true),
    vocab: vocab as string[],
    ...(LANG_INFO[lang].rom ? { rom: str(raw, 'rom', where) } : {}),
  }
}

export function validateScenario(data: unknown): Scenario {
  if (!isObj(data)) throw new Error('scénario invalide : objet attendu')
  const id = str(data, 'id', 'scenario')
  const title = str(data, 'title', 'scenario')
  if (!LANGS.includes(data.lang as Lang)) throw new Error(`scenario.lang doit valoir ${LANGS.join(', ')}`)
  const lang = data.lang as Lang
  if (lang !== 'en' && !id.startsWith(`${lang}-`)) throw new Error(`scenario.id doit être préfixé par « ${lang}- » (pas de collision entre langues)`)
  if (id.startsWith('boss') || id.startsWith('ai-') || id.startsWith('extra:') || id.includes(':')) throw new Error(`scenario.id « ${id} » réservé (boss, ai-, extra:)`)
  const cefr = (data.cefr ?? 'A1') as Cefr
  if (!CEFRS.includes(cefr)) throw new Error(`scenario.cefr doit valoir ${CEFRS.join(', ')}`)
  const first = (data.first ?? 'other') as Role
  if (first !== 'other' && first !== 'me') throw new Error('scenario.first doit valoir other ou me')
  // Les répliques alternent : la position suffit à dire qui parle.
  const cast = (list: Phrase[]) => list.map((p, i): Phrase => ({ ...p, role: (i % 2 === 0) === (first === 'other') ? 'other' : 'me' }))
  const variants = {} as Scenario['variants']
  if (data.phrases !== undefined) {
    if (!Array.isArray(data.phrases) || data.phrases.length === 0) throw new Error('scenario.phrases manquante ou vide')
    const phrases = cast(data.phrases.map((p, i) => phrase(p, `phrases[${i}]`, lang)))
    if (new Set(phrases.map((p) => p.id)).size !== phrases.length) throw new Error('phrases : id dupliqué')
    for (const lvl of LEVELS) variants[lvl] = phrases
    const icon = typeof data.icon === 'string' && data.icon ? data.icon : '◆'
    return { id, title, lang, icon, order: typeof data.order === 'number' ? data.order : 99, cefr, variants }
  }
  if (!isObj(data.variants)) throw new Error('scenario.variants manquant')
  for (const lvl of LEVELS) {
    const list = data.variants[lvl]
    if (!Array.isArray(list) || list.length === 0) throw new Error(`variants.${lvl} manquante ou vide`)
    const phrases = cast(list.map((p, i) => phrase(p, `variants.${lvl}[${i}]`, lang)))
    const seen = new Set<string>()
    for (const p of phrases) {
      if (seen.has(p.id)) throw new Error(`variants.${lvl} : id dupliqué « ${p.id} »`)
      seen.add(p.id)
    }
    variants[lvl] = phrases
  }
  const icon = typeof data.icon === 'string' && data.icon ? data.icon : '◆'
  const order = typeof data.order === 'number' ? data.order : 99
  return { id, title, lang, icon, order, cefr, variants }
}

/** Les ids de phrases servent de clé de progression : ils doivent être uniques dans toute l'appli. */
export function assertUniqueIds(scenarios: Scenario[]): void {
  const seen = new Map<string, string>()
  for (const s of scenarios) {
    for (const list of Object.values(s.variants)) {
      for (const p of list) {
        const owner = seen.get(p.id)
        if (owner && owner !== s.id) throw new Error(`id dupliqué « ${p.id} » entre « ${owner} » et « ${s.id} »`)
        seen.set(p.id, s.id)
      }
    }
  }
}
