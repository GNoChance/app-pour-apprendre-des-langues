import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveBackup } from './backup'

afterEach(() => vi.unstubAllGlobals())

describe('saveBackup', () => {
  it('utilise le partage natif quand les fichiers sont supportés', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { canShare: () => true, share })
    expect(await saveBackup('{}', 'a.json')).toBe('shared')
    expect(share).toHaveBeenCalledOnce()
  })
  it('renvoie "cancelled" si l\'utilisateur ferme la feuille de partage', async () => {
    const err = Object.assign(new Error('x'), { name: 'AbortError' })
    vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockRejectedValue(err) })
    expect(await saveBackup('{}', 'a.json')).toBe('cancelled')
  })
  it('télécharge via un lien quand le partage est absent', async () => {
    const click = vi.fn()
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('document', { createElement: () => ({ click }) })
    expect(await saveBackup('{}', 'a.json')).toBe('downloaded')
    expect(click).toHaveBeenCalledOnce()
  })
})
