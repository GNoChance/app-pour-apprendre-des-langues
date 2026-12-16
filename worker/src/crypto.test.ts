import { describe, expect, it } from 'vitest'
import { hashPassword, newToken, sha256Hex, tempPassword, timingSafeEqual, verifyPassword } from './crypto'

describe('mots de passe', () => {
  it('un mot de passe vérifie, un autre échoue', async () => {
    const rec = await hashPassword('correct horse')
    expect(await verifyPassword('correct horse', rec)).toBe(true)
    expect(await verifyPassword('wrong horse', rec)).toBe(false)
  })
  it('deux hachages du même mot de passe diffèrent (sel)', async () => {
    const a = await hashPassword('same-password')
    const b = await hashPassword('same-password')
    expect(a.salt).not.toBe(b.salt)
    expect(a.hash).not.toBe(b.hash)
  })
  it('iters vaut 100000', async () => {
    expect((await hashPassword('x')).iters).toBe(100000)
  })
})

describe('jetons', () => {
  it('newToken : 64 hex, deux appels différents', () => {
    const a = newToken()
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(newToken()).not.toBe(a)
  })
  it('sha256Hex connu', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
  it('timingSafeEqual : égalité et longueurs différentes', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true)
    expect(timingSafeEqual('abc', 'abd')).toBe(false)
    expect(timingSafeEqual('abc', 'abcd')).toBe(false)
  })
  it('tempPassword : 12 caractères, jamais 0 O 1 l I', () => {
    for (let i = 0; i < 200; i++) {
      const p = tempPassword()
      expect(p).toHaveLength(12)
      expect(p).not.toMatch(/[0O1lI]/)
    }
  })
})
