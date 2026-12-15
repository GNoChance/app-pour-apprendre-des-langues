import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { getLang, getLevel, isPlaced, setLang, setLevel, setPlaced } from './progress'
import { getHistory, recordRun } from './level'
import { bossId, BOSS_ID } from './journey'
import { exportProgress, importProgress } from './export'

beforeEach(async () => { await db.meta.clear() })

describe('progression par langue', () => {
  it('langue par défaut : anglais, puis choix mémorisé', async () => {
    expect(await getLang()).toBe('en')
    await setLang('it')
    expect(await getLang()).toBe('it')
  })
  it('niveau, placement et historique sont indépendants entre langues', async () => {
    await setLevel('A2', 'es'); await setPlaced('es')
    await recordRun({ level: 'A1', clean: 5, total: 10 }, 'es')
    expect(await getLevel('es')).toBe('A2')
    expect(await getLevel('en')).toBe('A0')
    expect(await getLevel('it')).toBe('A0')
    expect(await isPlaced('es')).toBe(true)
    expect(await isPlaced('it')).toBe(false)
    expect(await getHistory('es')).toHaveLength(1)
    expect(await getHistory('en')).toHaveLength(0)
  })
  it('changer de niveau dans une langue ne vide que son historique', async () => {
    await recordRun({ level: 'A0', clean: 9, total: 10 }, 'en')
    await recordRun({ level: 'A0', clean: 9, total: 10 }, 'it')
    await setLevel('A1', 'it')
    expect(await getHistory('it')).toEqual([])
    expect(await getHistory('en')).toHaveLength(1)
  })
  it('un boss par langue', () => {
    expect(bossId('en')).toBe(BOSS_ID)
    expect(bossId('it')).toBe('boss-it')
    expect(bossId('es')).toBe('boss-es')
  })
  it('export/import conserve la progression de chaque langue', async () => {
    await setLevel('A1', 'it'); await setPlaced('it'); await setLang('it')
    await recordRun({ level: 'A1', clean: 8, total: 10 }, 'it')
    const dump = await exportProgress()
    await db.meta.clear()
    await importProgress(dump)
    expect(await getLevel('it')).toBe('A1')
    expect(await isPlaced('it')).toBe(true)
    expect(await getLang()).toBe('it')
    expect(await getHistory('it')).toHaveLength(1)
  })
  it('refuse un code de langue inconnu dans les clés', async () => {
    await expect(importProgress(JSON.stringify({ version: 1, cards: [], meta: [{ key: 'level:xx', value: 'A1' }] }))).rejects.toThrow(/level/)
  })
})
