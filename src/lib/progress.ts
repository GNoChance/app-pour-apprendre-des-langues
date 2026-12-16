import { db } from './db'
import { DEFAULT_THEME, THEMES } from './themes'
import { CEFRS, type Cefr } from '../content/types'

export async function getXp(): Promise<number> {
  return ((await db.meta.get('xp'))?.value as number | undefined) ?? 0
}

export async function addXp(n: number, lang = 'en'): Promise<number> {
  return db.transaction('rw', db.meta, db.xpLog, async () => {
    const total = (await getXp()) + n
    await db.meta.put({ key: 'xp', value: total })
    await db.xpLog.add({ id: crypto.randomUUID(), at: Date.now(), amount: n, lang, weekly: true, sent: 0 })
    return total
  })
}

import { DEFAULT_LANGS, LANGS, LEVELS, type Lang, type Level } from '../content/types'

/** Clé de réglage propre à une langue (l'anglais garde les clés historiques). */
export const langKey = (base: string, lang: Lang = 'en') => (lang === 'en' ? base : `${base}:${lang}`)

export async function getLang(): Promise<Lang> {
  const v = (await db.meta.get('lang'))?.value
  return LANGS.includes(v as Lang) ? (v as Lang) : 'en'
}

export async function setLang(lang: Lang): Promise<void> {
  await db.meta.put({ key: 'lang', value: lang })
}

export async function getLevel(lang: Lang = 'en'): Promise<Level> {
  const v = (await db.meta.get(langKey('level', lang)))?.value
  return LEVELS.includes(v as Level) ? (v as Level) : 'A0'
}

export async function setLevel(level: Level, lang: Lang = 'en'): Promise<void> {
  await db.meta.put({ key: langKey('level', lang), value: level })
  await db.meta.delete(langKey('history', lang))
}

export async function getVoiceRate(): Promise<number> {
  return ((await db.meta.get('rate'))?.value as number | undefined) ?? 0.9
}

export async function setVoiceRate(rate: number): Promise<void> {
  await db.meta.put({ key: 'rate', value: rate })
}

export async function isPlaced(lang: Lang = 'en'): Promise<boolean> {
  return (await db.meta.get(langKey('placed', lang)))?.value === true
}

export async function setPlaced(lang: Lang = 'en'): Promise<void> {
  await db.meta.put({ key: langKey('placed', lang), value: true })
}

/** Langues proposées à l'accueil (réglage de profil, synchronisé). Toutes par défaut. */
export async function getEnabledLangs(): Promise<Lang[]> {
  const v = (await db.meta.get('langs'))?.value
  const ok = Array.isArray(v) ? LANGS.filter((l) => v.includes(l)) : []
  return ok.length ? ok : [...DEFAULT_LANGS]
}

export async function setEnabledLangs(langs: Lang[]): Promise<void> {
  const ok = LANGS.filter((l) => langs.includes(l))
  if (!ok.length || ok.length !== new Set(langs).size) throw new Error('Choisis au moins une langue.')
  await db.meta.put({ key: 'langs', value: ok })
}

export async function getTheme(): Promise<string> {
  const v = (await db.meta.get('theme'))?.value
  return typeof v === 'string' && THEMES.some((t) => t.id === v) ? v : DEFAULT_THEME
}

export async function setTheme(id: string): Promise<void> {
  await db.meta.put({ key: 'theme', value: id })
}

export async function getCefr(lang: Lang = 'en'): Promise<Cefr> {
  const v = (await db.meta.get(langKey('cefr', lang)))?.value
  return CEFRS.includes(v as Cefr) ? (v as Cefr) : 'A1'
}

export async function setCefr(cefr: Cefr, lang: Lang = 'en'): Promise<void> {
  await db.meta.put({ key: langKey('cefr', lang), value: cefr })
}
