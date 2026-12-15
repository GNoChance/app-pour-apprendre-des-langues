import { db } from './db'

export async function getXp(): Promise<number> {
  return ((await db.meta.get('xp'))?.value as number | undefined) ?? 0
}

export async function addXp(n: number): Promise<number> {
  const total = (await getXp()) + n
  await db.meta.put({ key: 'xp', value: total })
  return total
}

import { LEVELS, type Level } from '../content/types'

export async function getLevel(): Promise<Level> {
  const v = (await db.meta.get('level'))?.value
  return LEVELS.includes(v as Level) ? (v as Level) : 'A0'
}

export async function setLevel(level: Level): Promise<void> {
  await db.meta.put({ key: 'level', value: level })
  await db.meta.delete('history')
}

export async function getVoiceRate(): Promise<number> {
  return ((await db.meta.get('rate'))?.value as number | undefined) ?? 0.9
}

export async function setVoiceRate(rate: number): Promise<void> {
  await db.meta.put({ key: 'rate', value: rate })
}

export async function isPlaced(): Promise<boolean> {
  return (await db.meta.get('placed'))?.value === true
}

export async function setPlaced(): Promise<void> {
  await db.meta.put({ key: 'placed', value: true })
}
