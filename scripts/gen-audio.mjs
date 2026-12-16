// Génère les MP3 manquants de public/audio/ avec edge-tts (gratuit, sans clé).
// Prérequis : pip install edge-tts. Usage : npm run audio
import { readdirSync, readFileSync, existsSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const VOICES = { en: 'en-US-AriaNeural', it: 'it-IT-ElsaNeural', es: 'es-ES-ElviraNeural' }
const dir = new URL('../src/content/', import.meta.url)
const out = new URL('../public/audio/', import.meta.url)
mkdirSync(out, { recursive: true })

const todo = new Map()
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const s = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  for (const list of s.phrases ? [s.phrases] : Object.values(s.variants)) for (const p of list) todo.set(p.audio, { text: p.en, voice: process.env.TTS_VOICE ?? VOICES[s.lang] ?? VOICES.en })
}

let made = 0
for (const [file, { text, voice }] of todo) {
  const path = new URL(file, out).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  if (existsSync(path)) continue
  const r = spawnSync('python', ['-m', 'edge_tts', '--voice', voice, '--text', text, '--write-media', path], { stdio: 'inherit' })
  if (r.status !== 0) { console.error(`échec : ${file}`); process.exit(1) }
  made++
}
console.log(`${made} MP3 générés, ${todo.size - made} déjà présents.`)
