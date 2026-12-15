import { describe, expect, it, vi } from 'vitest'
import { handle, DAILY_LIMIT, type Env } from './handler'

const kv = () => {
  const m = new Map<string, string>()
  return { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v) }
}
const env = (over: Partial<Env> = {}): Env => ({ APP_TOKEN: 'secret', ANTHROPIC_API_KEY: 'k', ALLOWED_ORIGIN: 'https://app.example', QUOTA: kv(), ...over })
const body = { scenario: 'À l\'aéroport', level: 'A0', history: [], userText: 'Hello' }
const req = (o: { token?: string; origin?: string; method?: string; json?: unknown } = {}) =>
  new Request('https://w.example/chat', {
    method: o.method ?? 'POST',
    headers: { 'x-app-token': o.token ?? 'secret', origin: o.origin ?? 'https://app.example', 'content-type': 'application/json' },
    body: o.method === 'OPTIONS' ? undefined : JSON.stringify(o.json ?? body),
  })
const llm = (text: string) => vi.fn().mockImplementation(async () => new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200 }))
const good = JSON.stringify({ reply: 'Window or aisle?', corrections: [], missed: [], suggestions: ['Window, please.', 'Aisle, please.', 'I don\'t know.'] })

describe('proxy IA', () => {
  it('répond 200 avec la réponse structurée', async () => {
    const r = await handle(req(), env(), llm(good))
    expect(r.status).toBe(200)
    expect((await r.json() as { reply: string }).reply).toBe('Window or aisle?')
  })
  it('refuse un jeton incorrect (401)', async () => {
    expect((await handle(req({ token: 'nope' }), env(), llm(good))).status).toBe(401)
  })
  it('refuse une autre origine (403)', async () => {
    expect((await handle(req({ origin: 'https://evil.example' }), env(), llm(good))).status).toBe(403)
  })
  it('plafonne à 30 messages par jour (429)', async () => {
    const e = env(); const f = llm(good)
    expect(DAILY_LIMIT).toBe(30)
    for (let i = 0; i < DAILY_LIMIT; i++) expect((await handle(req(), e, f)).status).toBe(200)
    expect((await handle(req(), e, f)).status).toBe(429)
  })
  it('renvoie 502 si le modèle ne produit pas du JSON valide, sans consommer le quota de façon bloquante', async () => {
    const r = await handle(req(), env(), llm('pas du json'))
    expect(r.status).toBe(502)
  })
  it('compte une requête même si la réponse du modèle est illisible (coût déjà engagé)', async () => {
    const e = env(); const f = llm('pas du json')
    for (let i = 0; i < DAILY_LIMIT; i++) expect((await handle(req(), e, f)).status).toBe(502)
    expect((await handle(req(), e, f)).status).toBe(429)
  })
  it('renvoie 502 avec les en-têtes CORS si la réponse amont n\'est pas du JSON', async () => {
    const r = await handle(req(), env(), vi.fn().mockResolvedValue(new Response('<html>oops</html>', { status: 200 })))
    expect(r.status).toBe(502)
    expect(r.headers.get('access-control-allow-origin')).toBe('https://app.example')
  })
  it('expire les compteurs de quota (TTL)', async () => {
    const put = vi.fn(); const e = env({ QUOTA: { get: async () => null, put } })
    await handle(req(), e, llm(good))
    expect(put.mock.calls[0][2]).toMatchObject({ expirationTtl: expect.any(Number) })
  })
  it('accepte un JSON entouré de texte ou de balises', async () => {
    const r = await handle(req(), env(), llm('```json\n' + good + '\n```'))
    expect(r.status).toBe(200)
  })
  it('répond au préflight CORS (204) avec l\'origine autorisée', async () => {
    const r = await handle(req({ method: 'OPTIONS' }), env(), llm(good))
    expect(r.status).toBe(204)
    expect(r.headers.get('access-control-allow-origin')).toBe('https://app.example')
  })
  it('rejette une requête sans texte utilisateur (400)', async () => {
    expect((await handle(req({ json: { ...body, userText: '' } }), env(), llm(good))).status).toBe(400)
  })
  it('ne transmet jamais la clé API dans la réponse', async () => {
    const r = await handle(req(), env({ ANTHROPIC_API_KEY: 'sk-SECRET' }), llm(good))
    expect(await r.text()).not.toContain('sk-SECRET')
  })
})

describe('langue du jeu de rôle', () => {
  it('demande à l\'IA de jouer en italien', async () => {
    const f = llm(good)
    await handle(req({ json: { ...body, lang: 'it' } }), env(), f)
    const sent = JSON.parse((f.mock.calls[0][1] as RequestInit).body as string)
    expect(sent.system).toContain('italien')
  })
  it('retombe sur l\'anglais si la langue est inconnue', async () => {
    const f = llm(good)
    await handle(req({ json: { ...body, lang: 'xx' } }), env(), f)
    expect(JSON.parse((f.mock.calls[0][1] as RequestInit).body as string).system).toContain('anglais')
  })
})
