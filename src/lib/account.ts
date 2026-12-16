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

async function store(r: { token: string; user: UserInfo }): Promise<UserInfo> {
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
    await api('/api/logout', { method: 'POST' }, doFetch)
  } catch {
    /* hors ligne ou session déjà expirée : sans importance */
  } finally {
    await db.meta.delete('account')
    await db.meta.delete('syncCursor')
    await db.meta.delete('xpSynced')
    await db.syncSnap.clear()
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
  await db.syncSnap.clear()
}
