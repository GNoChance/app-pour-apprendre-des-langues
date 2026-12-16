import { describe, expect, it } from 'vitest'
import type { Env } from './db'
import { readJson } from './http'
import { ROUTES, route } from './router'
import { createTestDb } from './test-db'

const env = (): Env => ({
  DB: createTestDb(),
  ASSETS: { fetch: async () => new Response('asset') },
  INVITE_CODE: 'abc',
  ADMIN_PSEUDO: 'kevin',
  ANTHROPIC_API_KEY: 'k',
})

describe('routeur', () => {
  it('/api/inconnu → 404 JSON', async () => {
    const r = await route(new Request('https://x/api/inconnu'), env())
    expect(r.status).toBe(404)
    expect(await r.json()).toHaveProperty('error')
  })
  it('méthode non permise → 405', async () => {
    ROUTES.push(['POST', '/api/test-405', async () => new Response('ok')])
    expect((await route(new Request('https://x/api/test-405'), env())).status).toBe(405)
    expect((await route(new Request('https://x/api/test-405', { method: 'POST' }), env())).status).toBe(200)
  })
  it('/index.html passe à ASSETS', async () => {
    expect(await (await route(new Request('https://x/index.html'), env())).text()).toBe('asset')
  })
  it('extrait les paramètres de chemin', async () => {
    ROUTES.push(['GET', '/api/test-p/:name', async (_r, _e, c) => new Response(c.params.name)])
    expect(await (await route(new Request('https://x/api/test-p/ana%20b'), env())).text()).toBe('ana b')
  })
  it('un corps de 70 000 octets est refusé (413)', async () => {
    const req = new Request('https://x/api/x', { method: 'POST', body: JSON.stringify({ a: 'x'.repeat(70_000) }) })
    await expect(readJson(req)).rejects.toMatchObject({ status: 413 })
  })
  it('un corps illisible est refusé (400)', async () => {
    await expect(readJson(new Request('https://x/api/x', { method: 'POST', body: '{' }))).rejects.toMatchObject({ status: 400 })
  })
})
