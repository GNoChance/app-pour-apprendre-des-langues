import { db } from './db'

/** Erreur d'appel au serveur. `status` 0 = pas de connexion. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public retryAfter?: number) {
    super(message)
  }
}

export type ApiInit = { method?: string; body?: unknown }

export async function getToken(): Promise<string | null> {
  const v = (await db.meta.get('account'))?.value as { token?: string } | undefined
  return v?.token ?? null
}

/** Appelle l'API (même origine). Une réponse 401 sur une session existante efface seulement le jeton : les données locales restent. */
export async function api<T = unknown>(path: string, init: ApiInit = {}, doFetch: typeof fetch = fetch): Promise<T> {
  const token = await getToken()
  const headers: Record<string, string> = {}
  if (init.body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await doFetch(path, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
  } catch {
    throw new ApiError(0, 'Pas de connexion.')
  }
  if (res.status === 204) return undefined as T
  const data = (await res.json().catch(() => null)) as (T & { error?: string; retryAfter?: number }) | null
  if (!res.ok) {
    if (res.status === 401 && token) await db.meta.delete('account')
    throw new ApiError(res.status, data?.error ?? `Erreur du service (${res.status}).`, data?.retryAfter)
  }
  return data as T
}
