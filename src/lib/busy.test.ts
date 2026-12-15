import { describe, expect, it } from 'vitest'
import { guard } from './busy'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('guard (anti double tap)', () => {
  it('ignore les appels pendant qu\'une action est en cours', async () => {
    let calls = 0
    const g = guard(async () => { calls++; await sleep(20) })
    void g(); void g()
    await sleep(40)
    expect(calls).toBe(1)
  })
  it('accepte à nouveau un appel une fois l\'action terminée, même après une erreur', async () => {
    let calls = 0
    const g = guard(async () => { calls++; throw new Error('boom') })
    await g().catch(() => {})
    await g().catch(() => {})
    expect(calls).toBe(2)
  })
})
