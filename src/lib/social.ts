import { api, ApiError } from './api'

export type LangStat = { lang: string; level: string; cefr: string; stamps: number; acquired: number }
export type Profile = { pseudo: string; avatar: string; xpTotal: number; xpWeek: number; activeDaysWeek: number; langs: LangStat[] }
export type Friends = { friends: { pseudo: string; avatar: string }[]; incoming: { pseudo: string; avatar: string }[]; outgoing: { pseudo: string }[] }
export type Row = { pseudo: string; avatar: string; xp: number; me: boolean }
export type AdminUser = { pseudo: string; aiQuota: number; disabled: boolean; createdAt: number; xpTotal: number }

type F = typeof fetch | undefined

export const getStats = (f?: F) => api<Profile>('/api/stats', {}, f)
export const getFriends = (f?: F) => api<Friends>('/api/friends', {}, f)
export const getFriendProfile = (pseudo: string, f?: F) => api<Profile>(`/api/friends/${encodeURIComponent(pseudo)}`, {}, f)
/** Réponse identique que le pseudo existe ou non (pas d'énumération des comptes). */
export const requestFriend = (pseudo: string, f?: F) => api<void>('/api/friends/request', { method: 'POST', body: { pseudo } }, f)
export const answerFriend = (pseudo: string, accept: boolean, f?: F) =>
  api<void>(`/api/friends/${accept ? 'accept' : 'decline'}`, { method: 'POST', body: { pseudo } }, f)
export const removeFriend = (pseudo: string, f?: F) => api<void>(`/api/friends/${encodeURIComponent(pseudo)}`, { method: 'DELETE' }, f)
export const getLeaderboard = (scope: 'week' | 'total', f?: F) => api<{ rows: Row[] }>(`/api/leaderboard?scope=${scope}`, {}, f)

export const adminUsers = (f?: F) => api<{ users: AdminUser[] }>('/api/admin/users', {}, f)
export const adminReset = async (pseudo: string, f?: F) =>
  (await api<{ temporary: string }>(`/api/admin/users/${encodeURIComponent(pseudo)}/reset-password`, { method: 'POST' }, f)).temporary
export const adminPatch = (pseudo: string, patch: { aiQuota?: number; disabled?: boolean }, f?: F) =>
  api<void>(`/api/admin/users/${encodeURIComponent(pseudo)}`, { method: 'PATCH', body: patch }, f)

/** Message lisible pour l'écran (hors ligne, session expirée…). */
export function describeError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0) return 'Connexion requise : cet écran a besoin du réseau.'
    if (e.status === 401) return 'Ta session a expiré : reconnecte-toi depuis le profil.'
  }
  return (e as Error).message
}
