import { describe, expect, it } from 'vitest'
import { AVATARS, avatarOf } from './avatars'

describe('avatars', () => {
  it('12 avatars, ids uniques a01…a12', () => {
    expect(AVATARS).toHaveLength(12)
    expect(AVATARS.map((a) => a.id)).toEqual(Array.from({ length: 12 }, (_, i) => `a${String(i + 1).padStart(2, '0')}`))
    expect(new Set(AVATARS.map((a) => a.emoji)).size).toBe(12)
  })
  it('avatarOf d’un id inconnu renvoie l’avatar par défaut', () => {
    expect(avatarOf('zz').id).toBe('a01')
    expect(avatarOf('a07').id).toBe('a07')
  })
})
