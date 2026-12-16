// Fichiers de relecture pour des locuteurs natifs : un Markdown par langue, dans relecture/ (ignoré par git).
// Usage : npm run relecture            (toutes les langues)   |   npm run relecture -- ja ar   (certaines)
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import langs from '../src/langs.json' with { type: 'json' }

const dir = new URL('../src/content/', import.meta.url)
const out = new URL('../relecture/', import.meta.url)
mkdirSync(out, { recursive: true })
const wanted = process.argv.slice(2)
const CEFR_LABEL = { A1: 'Débutant', A2: 'Élémentaire', B1: 'Intermédiaire', B2: 'Avancé', C1: 'Autonome', C2: 'Bilingue' }

const scenarios = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
const cell = (s) => String(s).replace(/\|/g, '\\|')

for (const [code, info] of Object.entries(langs)) {
  if (wanted.length && !wanted.includes(code)) continue
  const mine = scenarios
    .filter((s) => (s.lang ?? 'en') === code && !/^(boss|ai-|extra:)/.test(s.id))
    .sort((a, b) => a.order - b.order)
  if (!mine.length) continue
  const lines = [
    `# Relecture — ${info.name}`, '',
    `Bonjour ! Cette appli sert à apprendre des langues pour voyager. Ces phrases en **${info.name.toLowerCase()}** ont été écrites par une IA et jamais relues par une personne dont c'est la langue. Merci de repérer ce qui sonne faux.`, '',
    'Pour chaque ligne, dis-moi seulement ce qui ne va pas :', '',
    '- la phrase est-elle naturelle, comme la dirait un natif ? (sinon : ta version)',
    '- la traduction française est-elle juste ?',
    info.rom ? '- la transcription latine correspond-elle à la phrase ?' : null,
    '- le niveau est-il cohérent avec l\'étiquette (A1 très simple … C2 très soutenu) ?', '',
    'Réponds par exemple : « B1 · doctor · 4 : on dit plutôt … ». Les lignes correctes, tu les ignores.', '',
  ].filter((l) => l !== null)
  for (const s of mine) {
    const phrases = s.phrases ?? s.variants.A0
    lines.push(`## ${s.cefr} · ${CEFR_LABEL[s.cefr]} — ${s.title} (\`${s.id.replace(`${code}-`, '')}\`)`, '')
    lines.push(info.rom ? '| n° | Phrase | Transcription | Français |' : '| n° | Phrase | Français |')
    lines.push(info.rom ? '|---|---|---|---|' : '|---|---|---|')
    phrases.forEach((p, i) => lines.push(info.rom ? `| ${i + 1} | ${cell(p.en)} | ${cell(p.rom ?? '')} | ${cell(p.fr)} |` : `| ${i + 1} | ${cell(p.en)} | ${cell(p.fr)} |`))
    lines.push('')
  }
  writeFileSync(new URL(`${code}.md`, out), lines.join('\n'), 'utf8')
  console.log(`${code}.md : ${mine.length} scénarios`)
}
