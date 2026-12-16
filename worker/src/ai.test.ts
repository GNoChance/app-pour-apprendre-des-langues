import { afterEach, describe, expect, it, vi } from 'vitest'
import { call, makeEnv, signup } from './test-helpers'

const good = { reply: 'Buongiorno!', corrections: [{ wrong: 'a', right: 'b', note_fr: 'n' }], missed: [{ en: 'x', fr: 'y' }], suggestions: ['uno', 'due', 'tre'] }
const llm = (text: string | object = good, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify({ content: [{ type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text) }] }), { status }))
const stub = (f: ReturnType<typeof llm>) => vi.stubGlobal('fetch', f)
const msg = { scenario: 'À l’aéroport', level: 'A0', history: [], userText: 'Hello' }
const ask = (env: ReturnType<typeof makeEnv>, t: string, body: object = msg, now?: number) => call(env, 'POST', '/api/ai', body, t, { now })
afterEach(() => vi.unstubAllGlobals())

describe('/api/ai', () => {
  it('sans session → 401, et aucun appel amont', async () => {
    const f = llm(); stub(f)
    expect((await call(makeEnv(), 'POST', '/api/ai', msg)).status).toBe(401)
    expect(f).not.toHaveBeenCalled()
  })
  it('répond avec la sortie du LLM, sans jamais exposer la clé', async () => {
    stub(llm()); const env = makeEnv(); const t = await signup(env, 'ana')
    const r = await ask(env, t)
    expect(r.status).toBe(200)
    expect(r.body).toEqual(good)
    expect(r.text).not.toContain('sk-test-secret')
  })
  it('envoie la clé à l’API Anthropic, le modèle et max_tokens 800', async () => {
    const f = llm(); stub(f); const env = makeEnv(); const t = await signup(env, 'ana')
    await ask(env, t)
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('sk-test-secret')
    const sent = JSON.parse(init.body as string)
    expect(sent.model).toBe('claude-haiku-5-5'); expect(sent.max_tokens).toBe(800)
  })
  it('le prompt dépend de la langue (italien) et retombe sur l’anglais si inconnue', async () => {
    const f = llm(); stub(f); const env = makeEnv(); const t = await signup(env, 'ana')
    await ask(env, t, { ...msg, lang: 'it' }); await ask(env, t, { ...msg, lang: 'xx' })
    const sys = (i: number) => JSON.parse(((f.mock.calls[i] as unknown as [string, RequestInit])[1]).body as string).system as string
    expect(sys(0)).toContain('italien'); expect(sys(1)).toContain('anglais')
  })
  it('clé Anthropic non configurée → 503 sans consommer le quota ni appeler l’amont', async () => {
    const f = llm(); stub(f); const env = makeEnv({ ANTHROPIC_API_KEY: '' }); const t = await signup(env, 'ana')
    const r = await ask(env, t)
    expect(r.status).toBe(503)
    expect(f).not.toHaveBeenCalled()
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM ai_usage').first<{ n: number }>())!.n).toBe(0)
  })
  it('message vide ou illisible → 400 sans consommer le quota', async () => {
    stub(llm()); const env = makeEnv(); const t = await signup(env, 'ana')
    expect((await ask(env, t, { ...msg, userText: '  ' })).status).toBe(400)
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM ai_usage').first<{ n: number }>())!.n).toBe(0)
  })
  it('quota : 10 passent, le 11e → 429 {remaining:0}', async () => {
    stub(llm()); const env = makeEnv(); const t = await signup(env, 'ana')
    for (let i = 0; i < 10; i++) expect((await ask(env, t)).status).toBe(200)
    const r = await ask(env, t)
    expect(r.status).toBe(429); expect(r.body.remaining).toBe(0)
  })
  it('le quota est par compte', async () => {
    stub(llm()); const env = makeEnv(); const a = await signup(env, 'ana'); const b = await signup(env, 'bob')
    await env.DB.prepare('UPDATE users SET ai_quota = 1').run()
    expect((await ask(env, a)).status).toBe(200); expect((await ask(env, a)).status).toBe(429)
    expect((await ask(env, b)).status).toBe(200)
  })
  it('ai_quota = 0 → 429 dès le premier', async () => {
    const f = llm(); stub(f); const env = makeEnv(); const t = await signup(env, 'ana')
    await env.DB.prepare('UPDATE users SET ai_quota = 0').run()
    expect((await ask(env, t)).status).toBe(429)
    expect(f).not.toHaveBeenCalled()
  })
  it('le décompte précède l’appel amont : une panne amont consomme quand même', async () => {
    stub(vi.fn(async () => new Response('boom', { status: 500 }))); const env = makeEnv(); const t = await signup(env, 'ana')
    await env.DB.prepare('UPDATE users SET ai_quota = 1').run()
    expect((await ask(env, t)).status).toBe(502)
    expect((await ask(env, t)).status).toBe(429)
  })
  it('le lendemain (Paris) le compteur repart', async () => {
    stub(llm()); const env = makeEnv(); const t0 = Date.parse('2026-12-16T12:00:00Z'); const t = await signup(env, 'ana', 'password1', t0)
    await env.DB.prepare('UPDATE users SET ai_quota = 1').run()
    expect((await ask(env, t, msg, t0)).status).toBe(200); expect((await ask(env, t, msg, t0)).status).toBe(429)
    expect((await ask(env, t, msg, t0 + 86_400_000)).status).toBe(200)
  })
  it('sortie amont non JSON → 502', async () => {
    stub(llm('pas du json du tout')); const env = makeEnv(); const t = await signup(env, 'ana')
    expect((await ask(env, t)).status).toBe(502)
  })
  it('amont injoignable → 502', async () => {
    stub(vi.fn(async () => { throw new Error('réseau') })); const env = makeEnv(); const t = await signup(env, 'ana')
    expect((await ask(env, t)).status).toBe(502)
  })
})
