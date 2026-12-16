import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { getEnabledLangs, setEnabledLangs } from './progress'

beforeEach(async () => { await db.meta.clear() })

describe('langues activées', () => {
  it('par défaut : toutes', async () => {
    expect(await getEnabledLangs()).toEqual(['en', 'it', 'es'])
  })
  it('se règle et se relit (ordre du catalogue)', async () => {
    await setEnabledLangs(['es', 'en'])
    expect(await getEnabledLangs()).toEqual(['en', 'es'])
  })
  it('au moins une langue : une liste vide ou inconnue est refusée', async () => {
    await expect(setEnabledLangs([])).rejects.toThrow()
    await expect(setEnabledLangs(['xx' as never])).rejects.toThrow()
  })
  it('une valeur corrompue retombe sur toutes les langues', async () => {
    await db.meta.put({ key: 'langs', value: 'n’importe quoi' })
    expect(await getEnabledLangs()).toEqual(['en', 'it', 'es'])
  })
})
