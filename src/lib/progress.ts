import { db } from './db'

export async function getXp(): Promise<number> {
  return ((await db.meta.get('xp'))?.value as number | undefined) ?? 0
}

export async function addXp(n: number): Promise<number> {
  const total = (await getXp()) + n
  await db.meta.put({ key: 'xp', value: total })
  return total
}
