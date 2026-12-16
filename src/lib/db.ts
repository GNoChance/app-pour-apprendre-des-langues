import Dexie, { type Table } from 'dexie'
import type { Card } from 'ts-fsrs'

export type CardRow = { id: string; card: Card; due: number }
export type ExtraRow = { id: string; en: string; fr: string; lang?: 'en' | 'it' | 'es' }
export type MetaRow = { key: string; value: unknown }
/** Journal d'XP : une ligne par gain, envoyée au serveur (`sent` : 0 à envoyer, 1 envoyé — IndexedDB n'indexe pas les booléens). */
export type XpEventRow = { id: string; at: number; amount: number; lang: string; weekly: boolean; sent: 0 | 1 }
/** Instantané de ce qui a déjà été synchronisé : détecte les changements locaux sans marquer chaque écriture. */
export type SnapRow = { key: string; hash: string; at: number }

class AppDB extends Dexie {
  cards!: Table<CardRow, string>
  meta!: Table<MetaRow, string>
  extra!: Table<ExtraRow, string>
  xpLog!: Table<XpEventRow, string>
  syncSnap!: Table<SnapRow, string>
  constructor() {
    super('holo-voyage')
    this.version(1).stores({ cards: 'id, due', meta: 'key' })
    this.version(2).stores({ cards: 'id, due', meta: 'key', extra: 'id' })
    this.version(3).stores({ cards: 'id, due', meta: 'key', extra: 'id', xpLog: 'id, sent', syncSnap: 'key' })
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
