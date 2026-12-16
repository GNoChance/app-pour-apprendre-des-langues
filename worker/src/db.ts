/** Sous-ensemble de l'API D1 utilisé par le Worker (évite d'importer les types Cloudflare). */
export interface Stmt {
  bind(...values: unknown[]): Stmt
  run(): Promise<{ meta: { changes: number } }>
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
}

export interface Db {
  prepare(sql: string): Stmt
  batch(stmts: Stmt[]): Promise<unknown[]>
}

export interface Env {
  DB: Db
  ASSETS: { fetch(req: Request): Promise<Response> }
  INVITE_CODE: string
  ADMIN_PSEUDO: string
  ANTHROPIC_API_KEY: string
}
