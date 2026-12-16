// Génère les MP3 manquants de public/audio/ avec edge-tts (gratuit, sans clé).
// Prérequis : pip install edge-tts. Usage : npm run audio
import { readdirSync, readFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs'
import { spawn } from 'node:child_process'

import langs from '../src/langs.json' with { type: 'json' }
const VOICES = Object.fromEntries(Object.entries(langs).map(([k, v]) => [k, v.voice]))
const dir = new URL('../src/content/', import.meta.url)
const out = new URL('../public/audio/', import.meta.url)
mkdirSync(out, { recursive: true })

const todo = new Map()
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const s = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  for (const list of s.phrases ? [s.phrases] : Object.values(s.variants)) for (const p of list) todo.set(p.audio, { text: p.en, voice: process.env.TTS_VOICE ?? VOICES[s.lang] ?? VOICES.en })
}

// Générations en parallèle (6 à la fois) : ~3 500 phrases en séquence prendraient plus d'une heure.
// Un MP3 vide ou tronqué (échec réseau) n'est pas un MP3 : on le refait.
const jobs = [...todo].filter(([file]) => {
  const path = new URL(file, out).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  if (existsSync(path) && statSync(path).size < 1000) unlinkSync(path)
  return !existsSync(path)
})
let made = 0, failed = 0
const run = ([file, { text, voice }]) => new Promise((resolve) => {
  const path = new URL(file, out).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  const p = spawn('python', ['-m', 'edge_tts', '--voice', voice, '--text', text, '--write-media', path], { stdio: 'ignore' })
  p.on('close', (code) => { if (code === 0) made++; else { failed++; console.error(`échec : ${file}`) } resolve() })
})
let next = 0
await Promise.all(Array.from({ length: 6 }, async () => { while (next < jobs.length) await run(jobs[next++]) }))
console.log(`${made} MP3 générés, ${todo.size - jobs.length} déjà présents, ${failed} échecs.`)
if (failed) process.exit(1)
