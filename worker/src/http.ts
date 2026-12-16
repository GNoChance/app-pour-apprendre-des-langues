export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message)
  }
}

export const json = (status: number, data: unknown): Response =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

export const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Response =>
  json(status, { error, ...extra })

/** Lit un corps JSON borné ; lève HttpError 413 (trop gros) ou 400 (illisible). */
export async function readJson(req: Request, maxBytes = 64_000): Promise<unknown> {
  const text = await req.text()
  if (new TextEncoder().encode(text).length > maxBytes) throw new HttpError(413, 'Requête trop volumineuse.')
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(400, 'Requête illisible.')
  }
}
