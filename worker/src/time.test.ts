import { describe, expect, it } from 'vitest'
import { parisDay, parisWeekStart } from './time'

describe('temps Europe/Paris', () => {
  it('parisDay en été et en hiver', () => {
    expect(parisDay(Date.parse('2026-10-24T22:30:00Z'))).toBe('2026-10-25')
    expect(parisDay(Date.parse('2026-10-25T23:30:00Z'))).toBe('2026-10-26')
  })
  it('parisWeekStart : le lundi 00:00 Paris', () => {
    expect(parisWeekStart(Date.parse('2026-10-28T12:00:00Z'))).toBe(Date.parse('2026-10-25T23:00:00Z'))
  })
  it('le dimanche appartient à la semaine du lundi précédent', () => {
    expect(parisWeekStart(Date.parse('2026-10-25T20:00:00Z'))).toBe(Date.parse('2026-10-18T22:00:00Z'))
  })
  it('le lundi 00:30 Paris est déjà la nouvelle semaine', () => {
    expect(parisWeekStart(Date.parse('2026-12-13T23:30:00Z'))).toBe(Date.parse('2026-12-13T23:00:00Z'))
  })
})
