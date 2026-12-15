import Dexie, { type Table } from 'dexie'
import type { Card } from 'ts-fsrs'

export type CardRow = { id: string; card: Card; due: number }
export type ExtraRow = { id: string; en: string; fr: string; lang?: 'en' | 'it' | 'es' }
export type MetaRow = { key: string; value: unknown }

class AppDB extends Dexie {
  cards!: Table<CardRow, string>
  meta!: Table<MetaRow, string>
  extra!: Table<ExtraRow, string>
  constructor() {
    super('holo-voyage')
    this.version(1).stores({ cards: 'id, due', meta: 'key' })
    this.version(2).stores({ cards: 'id, due', meta: 'key', extra: 'id' })
  }
}

export const db = new AppDB()

/** Demande au navigateur de ne pas purger le stockage (iOS : surtout en PWA installée). */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
