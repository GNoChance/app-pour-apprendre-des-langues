import type { Env } from './db'
import { route } from './router'

export default { fetch: (req: Request, env: Env) => route(req, env) }
