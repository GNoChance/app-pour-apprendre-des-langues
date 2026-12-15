import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = () => readFileSync(new URL('./theme.css', import.meta.url), 'utf8')

describe('thème HoloHQ', () => {
  it('définit les tokens de couleur du design', () => {
    const c = css()
    expect(c).toContain('--bg: #020509')
    expect(c).toContain('--c: #4fd8ff')
    expect(c).toContain('--c2: #ffb547')
    expect(c).toContain('--ok: #4ade80')
  })
  it('respecte prefers-reduced-motion', () => {
    expect(css()).toContain('prefers-reduced-motion')
  })
  it('garde des cibles tactiles de 48 px minimum sur les boutons', () => {
    expect(css()).toMatch(/\.btn[^}]*min-height:\s*48px/s)
  })
})
