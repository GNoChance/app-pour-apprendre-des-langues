import { body, requireAuth } from './auth'
import { fail, HttpError, json } from './http'
import type { Route } from './router'
import { parisDay } from './time'

export const MODEL = 'claude-haiku-5-5'
const LANG_NAMES: Record<string, string> = { en: 'anglais', it: 'italien', es: 'espagnol', de: 'allemand', pt: 'portugais', nl: 'néerlandais', pl: 'polonais', sv: 'suédois', da: 'danois', tr: 'turc', ro: 'roumain', ru: 'russe', el: 'grec moderne', ar: 'arabe standard moderne', hi: 'hindi', ja: 'japonais', ko: 'coréen', zh: 'chinois mandarin' }

type Turn = { role: 'user' | 'assistant'; text: string }

const SYSTEM = (scenario: string, level: string, lang: string) => `Tu es un interlocuteur de jeu de rôle pour un débutant francophone qui apprend la langue suivante pour voyager : ${LANG_NAMES[lang]}. Scénario : « ${scenario} ». Niveau du joueur : ${level} (A0 = phrases de 3 à 6 mots, vocabulaire de base ; A1 = phrases simples ; A2 = phrases courantes).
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

const ai = requireAuth(async (req, env, { now }, user) => {
  const input = await body(req)
  const userText = typeof input.userText === 'string' ? input.userText.trim().slice(0, 300) : ''
  if (!userText) throw new HttpError(400, 'Message vide.')
  const scenario = typeof input.scenario === 'string' ? input.scenario.slice(0, 80) : 'voyage'
  const level = ['A0', 'A1', 'A2'].includes(input.level as string) ? (input.level as string) : 'A0'
  const lang = typeof input.lang === 'string' && input.lang in LANG_NAMES ? input.lang : 'en'
  const history = (Array.isArray(input.history) ? (input.history as Turn[]) : [])
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string')
    .slice(-12).map((t) => ({ role: t.role, content: t.text.slice(0, 300) }))

  if (!env.ANTHROPIC_API_KEY) return fail(503, 'La conversation IA n’est pas encore activée.')

  // Quota du jour (Europe/Paris) compté AVANT l'appel amont : une réponse illisible a déjà coûté de l'argent.
  const quota = (await env.DB.prepare('SELECT ai_quota FROM users WHERE id = ?').bind(user.id).first<{ ai_quota: number }>())?.ai_quota ?? 0
  const spent = quota > 0 && (await env.DB.prepare(
    'INSERT INTO ai_usage (user_id, day, count) VALUES (?1, ?2, 1) ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1 WHERE count < ?3',
  ).bind(user.id, parisDay(now), quota).run()).meta.changes > 0
  if (!spent) return fail(429, 'Quota du jour atteint, reviens demain.', { remaining: 0 })

  let res: Response
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 800, system: SYSTEM(scenario, level, lang), messages: [...history, { role: 'user', content: userText }] }),
    })
  } catch { return fail(502, 'Service IA injoignable.') }
  if (!res.ok) return fail(502, 'Erreur du service IA.')

  let data: { content?: { type: string; text?: string }[] }
  try { data = (await res.json()) as typeof data } catch { return fail(502, 'Réponse IA illisible.') }
  const out = clean(extractJson(data.content?.find((c) => c.type === 'text')?.text ?? ''))
  return out ? json(200, out) : fail(502, 'Réponse IA illisible.')
})

export const aiRoutes: Route[] = [['POST', '/api/ai', ai]]
