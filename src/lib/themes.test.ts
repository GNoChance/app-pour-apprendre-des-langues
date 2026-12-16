import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { getTheme, setTheme } from './progress'
import { SYNC_KEY } from './sync'
import { applyTheme, contrast, DEFAULT_THEME, THEMES, themeById } from './themes'

const KEYS = ['bg', 'bg-glow', 'panel-a', 'panel-b', 'line', 'text', 'title', 'muted', 'c', 'c2', 'ok', 'err', 'hi', 'font-ui', 'font-mono', 'bevel', 'radius', 'glow', 'dots', 'mark', 'tt', 'ls', 'tglow']

describe('thèmes', () => {
  it('6 thèmes × 3 variantes, ids uniques', () => {
    expect(THEMES).toHaveLength(18)
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(18)
    expect(new Set(THEMES.map((t) => t.group)).size).toBe(6)
    for (const g of new Set(THEMES.map((t) => t.group))) expect(THEMES.filter((t) => t.group === g)).toHaveLength(3)
  })
  it.each(THEMES.map((t) => [t.id, t] as const))('%s : toutes les variables sont définies', (_id, t) => {
    expect(Object.keys(t.vars).sort()).toEqual([...KEYS].sort())
  })
  it.each(THEMES.map((t) => [t.id, t] as const))('%s : texte lisible (contraste ≥ 4,5 sur fond et panneau)', (_id, t) => {
    const x = t.vars
    for (const bg of [x.bg, x['panel-a'], x['panel-b']]) {
      expect(contrast(x.text, bg), `text/${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(x.title, bg), `title/${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const bg of [x.bg, x['panel-b']]) {
      expect(contrast(x.muted, bg), `muted/${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(x.c, bg), `c/${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(x.ok, bg), `ok/${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(x.err, bg), `err/${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(x.c2, x['panel-b']), 'c2').toBeGreaterThanOrEqual(3)
  })
  it('applyTheme pose les variables, mémorise le choix, et un id inconnu retombe sur le thème par défaut', () => {
    const store: Record<string, string> = {}
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } })
    vi.stubGlobal('document', { querySelector: () => ({ setAttribute: () => {} }) })
    const props: Record<string, string> = {}
    const root = { style: { setProperty: (k: string, v: string) => { props[k] = v }, getPropertyValue: (k: string) => props[k] ?? '' }, dataset: {} as Record<string, string> } as unknown as HTMLElement
    applyTheme('oc-plage', root)
    expect(root.style.getPropertyValue('--bg')).toBe('#f8f1e0')
    expect(root.dataset.theme).toBe('oc-plage')
    expect(localStorage.getItem('theme')).toBe('oc-plage')
    expect(applyTheme('nimporte-quoi', root).id).toBe(DEFAULT_THEME)
    expect(themeById(undefined).id).toBe(DEFAULT_THEME)
    vi.unstubAllGlobals()
  })
})

describe('choix du thème', () => {
  beforeEach(async () => { await db.meta.clear() })
  it('par défaut Cyan HoloHQ ; se retient ; une valeur inconnue (autre version) retombe sur le défaut', async () => {
    expect(await getTheme()).toBe(DEFAULT_THEME)
    await setTheme('jp-neon')
    expect(await getTheme()).toBe('jp-neon')
    await db.meta.put({ key: 'theme', value: 'theme-futur' })
    expect(await getTheme()).toBe(DEFAULT_THEME)
  })
  it('la clé « theme » est synchronisée entre appareils', () => { expect(SYNC_KEY.test('theme')).toBe(true) })
})
