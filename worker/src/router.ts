import type { Env } from './db'
import { adminRoutes } from './admin'
import { aiRoutes } from './ai'
import { authRoutes } from './auth'
import { friendRoutes } from './friends'
import { fail, HttpError } from './http'
import { syncRoutes } from './sync'

export type Ctx = { url: URL; params: Record<string, string>; now: number }
export type Handler = (req: Request, env: Env, ctx: Ctx) => Promise<Response>
export type Route = [method: string, pattern: string, handler: Handler]

/** Les modules ajoutent leurs routes ici (voir les tâches suivantes). */
export const ROUTES: Route[] = [...authRoutes, ...syncRoutes, ...friendRoutes, ...aiRoutes, ...adminRoutes]

function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/')
  const b = path.split('/')
  if (a.length !== b.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) {
      try {
        params[a[i].slice(1)] = decodeURIComponent(b[i])
      } catch {
        return null
      }
    } else if (a[i] !== b[i]) return null
  }
  return params
}

export async function route(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const url = new URL(req.url)
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
  let pathMatched = false
  for (const [method, pattern, handler] of ROUTES) {
    const params = match(pattern, url.pathname)
    if (!params) continue
    pathMatched = true
    if (method !== req.method) continue
    try {
      return await handler(req, env, { url, params, now })
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message, e.extra)
      return fail(500, 'Erreur du service.')
    }
  }
  return pathMatched ? fail(405, 'Méthode non permise.') : fail(404, 'Introuvable.')
}
