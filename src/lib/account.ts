import { api } from './api'
import { db } from './db'

export type Account = { token: string; pseudo: string }
export type UserInfo = { pseudo: string; avatar: string; visible: boolean; aiQuota: number; isAdmin: boolean }

export async function getAccount(): Promise<Account | null> {
  const v = (await db.meta.get('account'))?.value as Partial<Account> | undefined
  return v?.token && v.pseudo ? { token: v.token, pseudo: v.pseudo } : null
}

export async function isLoggedIn(): Promise<boolean> {
  return (await getAccount()) !== null
}

/** Pseudo (minuscules) du compte à qui appartient la progression de cet appareil, ou null (progression d'avant les comptes). */
export async function getSyncOwner(): Promise<string | null> {
  const v = (await db.meta.get('syncOwner'))?.value
  return typeof v === 'string' ? v : null
}

/** Efface la progression locale (cartes, réglages, XP, état de synchro) : utilisée quand un AUTRE compte prend l'appareil. */
async function resetLocalProgress(): Promise<void> {
  await db.transaction('rw', [db.cards, db.extra, db.xpLog, db.syncSnap, db.meta], async () => {
    await Promise.all([db.cards.clear(), db.extra.clear(), db.xpLog.clear(), db.syncSnap.clear(), db.meta.clear()])
  })
}

/**
 * Rattache l'appareil au compte qui se connecte. Première fois : il reprend la progression locale (d'avant les comptes).
 * Même compte qu'avant : rien ne change. Autre compte : la progression de l'ancien (déjà sur son compte) est retirée de l'appareil.
 */
async function claimDevice(pseudo: string): Promise<void> {
  const lc = pseudo.toLowerCase()
  const owner = await getSyncOwner()
  if (owner !== null && owner !== lc) await resetLocalProgress()
  await db.meta.put({ key: 'syncOwner', value: lc })
}

async function store(r: { token: string; user: UserInfo }): Promise<UserInfo> {
  await claimDevice(r.user.pseudo)
  await db.meta.put({ key: 'account', value: { token: r.token, pseudo: r.user.pseudo } })
  return r.user
}

export async function register(pseudo: string, password: string, invite: string, doFetch?: typeof fetch): Promise<UserInfo> {
  return store(await api<{ token: string; user: UserInfo }>('/api/register', { method: 'POST', body: { pseudo, password, invite, device: 'PWA' } }, doFetch))
}

export async function login(pseudo: string, password: string, doFetch?: typeof fetch): Promise<UserInfo> {
  return store(await api<{ token: string; user: UserInfo }>('/api/login', { method: 'POST', body: { pseudo, password, device: 'PWA' } }, doFetch))
}

/** Se déconnecte : le jeton local est effacé même si le serveur est injoignable. Les données restent sur l'appareil. */
export async function logout(doFetch?: typeof fetch): Promise<void> {
  try {
    const { syncNow } = await import('./sync') // dernier envoi de ce qui reste (sans effet hors ligne)
    await syncNow(doFetch)
    await api('/api/logout', { method: 'POST' }, doFetch)
  } catch {
    /* hors ligne ou session déjà expirée : sans importance */
  } finally {
    // L'état de synchro (curseur, instantanés, XP connu) reste : se reconnecter au MÊME compte ne renvoie rien en double.
    await db.meta.delete('account')
  }
}

export async function fetchMe(doFetch?: typeof fetch): Promise<UserInfo> {
  return (await api<{ user: UserInfo }>('/api/me', {}, doFetch)).user
}

export async function updateProfile(patch: { avatar?: string; visible?: boolean }, doFetch?: typeof fetch): Promise<UserInfo> {
  return (await api<{ user: UserInfo }>('/api/me', { method: 'PATCH', body: patch }, doFetch)).user
}

export async function changePassword(current: string, next: string, doFetch?: typeof fetch): Promise<void> {
  await api('/api/password', { method: 'POST', body: { current, next } }, doFetch)
}

/** Supprime le compte sur le serveur ; la progression reste sur cet appareil. */
export async function deleteAccount(password: string, doFetch?: typeof fetch): Promise<void> {
  await api('/api/me', { method: 'DELETE', body: { password } }, doFetch)
  await db.meta.delete('account')
  await db.meta.delete('syncCursor')
  await db.meta.delete('xpSynced')
  await db.meta.delete('syncOwner')
  await db.syncSnap.clear()
}
