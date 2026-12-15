import { createEmptyCard, fsrs, Rating as FsrsRating, type Grade } from 'ts-fsrs'
import { db } from './db'
import type { Rating } from './rating'

const scheduler = fsrs()
const GRADE: Record<Rating, Grade> = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
}

export const ACQUIRED_STABILITY_DAYS = 7

export async function reviewCard(phraseId: string, rating: Rating, now: Date = new Date()): Promise<void> {
  const row = await db.cards.get(phraseId)
  const current = row?.card ?? createEmptyCard(now)
  const { card } = scheduler.next(current, now, GRADE[rating])
  await db.cards.put({ id: phraseId, card, due: card.due.getTime() })
}

export async function dueCards(now: Date = new Date()): Promise<string[]> {
  const rows = await db.cards.where('due').belowOrEqual(now.getTime()).toArray()
  return rows.map((r) => r.id)
}

export async function isAcquired(phraseId: string): Promise<boolean> {
  const row = await db.cards.get(phraseId)
  return !!row && row.card.stability >= ACQUIRED_STABILITY_DAYS
}

export async function acquiredCount(): Promise<number> {
  const rows = await db.cards.toArray()
  return rows.filter((r) => r.card.stability >= ACQUIRED_STABILITY_DAYS).length
}
