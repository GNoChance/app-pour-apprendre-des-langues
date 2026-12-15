export const DAILY_LIMIT = 30
export const MODEL = 'claude-haiku-5-5'

export interface KV { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> }
export interface Env { APP_TOKEN: string; ANTHROPIC_API_KEY: string; ALLOWED_ORIGIN: string; QUOTA: KV }

type Turn = { role: 'user' | 'assistant'; text: string }
type Fetch = typeof fetch

const cors = (env: Env): Record<string, string> => ({
  'access-control-allow-origin': env.ALLOWED_ORIGIN,
  'access-control-allow-headers': 'content-type, x-app-token',
  'access-control-allow-methods': 'POST, OPTIONS',
  vary: 'origin',
})
const json = (env: Env, status: number, data: unknown) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors(env), 'content-type': 'application/json' } })

const LANG_NAMES: Record<string, string> = { en: 'anglais', it: 'italien', es: 'espagnol' }

const SYSTEM = (scenario: string, level: string, lang: string) => `Tu es un interlocuteur de jeu de rôle pour un débutant francophone qui apprend l'${LANG_NAMES[lang]} pour voyager. Scénario : « ${scenario} ». Niveau du joueur : ${level} (A0 = phrases de 3 à 6 mots, vocabulaire de base ; A1 = phrases simples ; A2 = phrases courantes).
Joue ton rôle (agent, serveur, réceptionniste…) en ${LANG_NAMES[lang]} simple et bienveillant, une réplique courte à la fois.
Réponds UNIQUEMENT par un objet JSON, sans texte autour : {"reply": "ta réplique en ${LANG_NAMES[lang]}", "corrections": [{"wrong": "...", "right": "...", "note_fr": "explication courte en français"}], "missed": [{"en": "mot ou phrase à retenir", "fr": "traduction"}], "suggestions": ["3 réponses courtes possibles du joueur, en ${LANG_NAMES[lang]}"]}.
« corrections » : seulement les vraies erreurs du dernier message du joueur (vide sinon). « missed » : au plus 2 éléments utiles à réviser.`

export function extractJson(text: string): Record<string, unknown> | null {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try { return JSON.parse(text.slice(a, b + 1)) } catch { return null }
}

function clean(raw: Record<string, unknown> | null) {
  if (!raw || typeof raw.reply !== 'string' || raw.reply.trim() === '') return null
  const arr = (v: unknown) => (Array.isArray(v) ? v : [])
  return {
    reply: raw.reply,
    corrections: arr(raw.corrections).filter((c) => c && typeof c.wrong === 'string' && typeof c.right === 'string').slice(0, 3),
    missed: arr(raw.missed).filter((m) => m && typeof m.en === 'string' && typeof m.fr === 'string').slice(0, 2),
    suggestions: arr(raw.suggestions).filter((s) => typeof s === 'string').slice(0, 3),
  }
}

const day = () => new Date().toISOString().slice(0, 10)

export async function handle(req: Request, env: Env, doFetch: Fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) })
  if (req.headers.get('origin') !== env.ALLOWED_ORIGIN) return json(env, 403, { error: 'origine refusée' })
  if (req.method !== 'POST') return json(env, 405, { error: 'méthode non autorisée' })
  if (!env.APP_TOKEN || req.headers.get('x-app-token') !== env.APP_TOKEN) return json(env, 401, { error: 'jeton invalide' })

  let input: { scenario?: unknown; lang?: unknown; level?: unknown; history?: unknown; userText?: unknown }
  try { input = await req.json() } catch { return json(env, 400, { error: 'JSON illisible' }) }
  const userText = typeof input.userText === 'string' ? input.userText.trim().slice(0, 300) : ''
  if (!userText) return json(env, 400, { error: 'message vide' })
  const scenario = typeof input.scenario === 'string' ? input.scenario.slice(0, 80) : 'voyage'
  const level = ['A0', 'A1', 'A2'].includes(input.level as string) ? (input.level as string) : 'A0'
  const lang = typeof input.lang === 'string' && input.lang in LANG_NAMES ? input.lang : 'en'
  const history = (Array.isArray(input.history) ? (input.history as Turn[]) : [])
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string')
    .slice(-12).map((t) => ({ role: t.role, content: t.text.slice(0, 300) }))

  const key = `q:${day()}`
  const used = Number((await env.QUOTA.get(key)) ?? '0')
  if (used >= DAILY_LIMIT) return json(env, 429, { error: `plafond de ${DAILY_LIMIT} messages atteint pour aujourd'hui` })

  // Compté avant l'appel amont : une réponse illisible a déjà coûté de l'argent.
  await env.QUOTA.put(key, String(used + 1), { expirationTtl: 172800 })

  let res: Response
  try {
    res = await doFetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 800, system: SYSTEM(scenario, level, lang), messages: [...history, { role: 'user', content: userText }] }),
    })
  } catch { return json(env, 502, { error: 'service IA injoignable' }) }
  if (!res.ok) return json(env, 502, { error: 'erreur du service IA' })

  let data: { content?: { type: string; text?: string }[] }
  try { data = (await res.json()) as typeof data } catch { return json(env, 502, { error: 'réponse IA illisible' }) }
  const text = data.content?.find((c) => c.type === 'text')?.text ?? ''
  const out = clean(extractJson(text))
  if (!out) return json(env, 502, { error: 'réponse IA illisible' })

  return json(env, 200, out)
}
