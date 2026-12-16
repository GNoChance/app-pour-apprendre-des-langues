// Aides pour les tests du Worker (jamais importé par le code de production).
import type { Db, Env, Stmt } from './db'
import { route } from './router'
import { createTestDb } from './test-db'

export const makeEnv = (over: Partial<Env> = {}): Env => ({
  DB: createTestDb(),
  ASSETS: { fetch: async () => new Response('asset') },
  INVITE_CODE: 'abc',
  ADMIN_PSEUDO: 'kevin',
  ANTHROPIC_API_KEY: 'sk-test-secret',
  ...over,
})

/** Enveloppe une base pour compter les requêtes comme D1 : un `batch` compte pour une seule. */
export function countingDb(inner: Db): { db: Db; count: () => number; reset: () => void } {
  let n = 0, mute = 0
  const wrap = (s: Stmt): Stmt => ({
    bind: (...v) => wrap(s.bind(...v)),
    run: () => { if (!mute) n++; return s.run() },
    first: <T>() => { if (!mute) n++; return s.first<T>() },
    all: <T>() => { if (!mute) n++; return s.all<T>() },
  })
  return {
    db: {
      prepare: (sql) => wrap(inner.prepare(sql)),
      batch: async (stmts) => { n++; mute++; try { return await inner.batch(stmts) } finally { mute-- } },
    },
    count: () => n,
    reset: () => { n = 0 },
  }
}

export type Reply = { status: number; body: any; text: string }

export async function call(
  env: Env, method: string, path: string, body?: unknown, token?: string, opts: { ip?: string; now?: number } = {},
): Promise<Reply> {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'cf-connecting-ip': opts.ip ?? '1.1.1.1' }
  if (token) headers.authorization = `Bearer ${token}`
  const res = await route(new Request(`https://app.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, opts.now)
  const text = await res.text()
  let parsed: any = null
  try { parsed = text ? JSON.parse(text) : null } catch { /* corps vide ou non JSON */ }
  return { status: res.status, body: parsed, text }
}

export async function signup(env: Env, pseudo: string, password = 'password1', now?: number): Promise<string> {
  const r = await call(env, 'POST', '/api/register', { pseudo, password, invite: env.INVITE_CODE }, undefined, { now })
  if (r.status !== 201) throw new Error(`inscription ratée (${r.status}) : ${r.text}`)
  return r.body.token as string
}
