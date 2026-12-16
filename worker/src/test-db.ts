// Simulation de D1 sur node:sqlite — UNIQUEMENT pour les tests.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db, Stmt } from './db'

type Sqlite = {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void
    prepare(sql: string): { run(...v: unknown[]): { changes: number | bigint }; get(...v: unknown[]): unknown; all(...v: unknown[]): unknown[] }
  }
}
const sqlite = (process as unknown as { getBuiltinModule(n: string): unknown }).getBuiltinModule('node:sqlite') as Sqlite

export function createTestDb(): Db {
  const raw = new sqlite.DatabaseSync(':memory:')
  raw.exec('PRAGMA foreign_keys = ON')
  const dir = join(process.cwd(), 'worker', 'migrations')
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) raw.exec(readFileSync(join(dir, f), 'utf8'))

  const make = (sql: string, values: unknown[] = []): Stmt => ({
    bind: (...v) => make(sql, v),
    run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...values).changes) } }),
    first: async <T>() => ((raw.prepare(sql).get(...values) as T | undefined) ?? null),
    all: async <T>() => ({ results: raw.prepare(sql).all(...values) as T[] }),
  })
  return {
    prepare: (sql) => make(sql),
    batch: async (stmts) => {
      raw.exec('BEGIN')
      try {
        const out: unknown[] = []
        for (const s of stmts) out.push(await s.run())
        raw.exec('COMMIT')
        return out
      } catch (e) {
        raw.exec('ROLLBACK')
        throw e
      }
    },
  }
}
