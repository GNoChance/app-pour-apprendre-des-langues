import { describe, expect, it } from 'vitest'
import { createTestDb } from './test-db'

const addUser = (db: ReturnType<typeof createTestDb>, pseudo: string) =>
  db.prepare('INSERT INTO users (pseudo, pseudo_lc, pw_hash, pw_salt, pw_iters, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(pseudo, pseudo.toLowerCase(), 'h', 's', 1, 0).run()

describe('base de test D1', () => {
  it('applique les migrations et crée les 8 tables', async () => {
    const db = createTestDb()
    const { results } = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all<{ name: string }>()
    expect(results.map((r) => r.name).sort()).toEqual(
      ['ai_usage', 'cards', 'friendships', 'kv', 'login_attempts', 'sessions', 'users', 'xp_events'],
    )
  })
  it('rejette un pseudo en double (casse ignorée)', async () => {
    const db = createTestDb()
    await addUser(db, 'kevin')
    await expect(addUser(db, 'Kevin')).rejects.toThrow()
  })
  it('refuse une amitié user_a >= user_b', async () => {
    const db = createTestDb()
    await addUser(db, 'a'); await addUser(db, 'b')
    await expect(
      db.prepare("INSERT INTO friendships (user_a, user_b, requester, status, created_at) VALUES (2, 1, 1, 'pending', 0)").run(),
    ).rejects.toThrow()
  })
  it('supprimer un compte efface ses sessions (cascade)', async () => {
    const db = createTestDb()
    await addUser(db, 'a')
    await db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, last_seen, expires_at) VALUES ('t', 1, 0, 0, 9)").run()
    await db.prepare('DELETE FROM users WHERE id = 1').run()
    expect((await db.prepare('SELECT COUNT(*) AS n FROM sessions').first<{ n: number }>())!.n).toBe(0)
  })
})
