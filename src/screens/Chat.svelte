<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { listScenarios } from '../content'
  import { askAi, getAiConfig, type AiReply } from '../lib/ai'
  import { addExtraPhrase } from '../lib/extra'
  import { getLevel } from '../lib/progress'
  import { playPhrase } from '../lib/audio'
  import { guard } from '../lib/busy'
  import type { Lang, Level } from '../content/types'

  let { run, onDone }: { run: { id: string; lang: Lang }; onDone: () => void } = $props()
  const scenario = listScenarios().find((s) => s.id === run.id) ?? listScenarios()[0]
  const OPENERS: Record<Lang, string[]> = { en: ['Hello!', 'Good morning!', 'Excuse me.'], it: ['Buongiorno!', 'Salve!', 'Scusi.'], es: ['¡Hola!', '¡Buenos días!', 'Disculpe.'] }
  let level = $state<Level>('A0')
  let turns = $state<{ role: 'user' | 'assistant'; text: string }[]>([])
  let last = $state<AiReply | null>(null)
  let suggestions = $state<string[]>(OPENERS[scenario.lang])
  let input = $state(''), error = $state(''), learned = $state(0)

  onMount(async () => { level = await getLevel(scenario.lang) })

  const send = guard(async (text: string) => {
    const userText = text.trim()
    if (!userText) return
    error = ''
    try {
      const r = await askAi(await getAiConfig(), { scenario: scenario.title, lang: scenario.lang, level, history: turns, userText })
      turns = [...turns, { role: 'user', text: userText }, { role: 'assistant', text: r.reply }]
      last = r
      suggestions = r.suggestions
      input = ''
      for (const m of r.missed) { await addExtraPhrase(m, scenario.lang); learned++ }
      void playPhrase({ id: '', lang: scenario.lang, en: r.reply, fr: '', audio: '', hint: '', vocab: [] })
    } catch (e) { error = (e as Error).message }
  })
</script>

<p class="mono muted">◢ {scenario.icon} {scenario.title} · conversation · niveau {level}</p>
<div class="log" role="log" aria-live="polite">
  {#each turns as t}<p class={t.role}>{t.text}</p>{/each}
  {#if turns.length === 0}<p class="muted">Lance la conversation : choisis une phrase ou écris la tienne.</p>{/if}
</div>

{#if last && last.corrections.length}
  <Panel title="Correction">
    {#each last.corrections as c}<p class="corr"><s>{c.wrong}</s> → <b>{c.right}</b><br /><span class="muted">{c.note_fr ?? ''}</span></p>{/each}
  </Panel>
{/if}
{#if learned}<p class="mono amb">+{learned} à réviser (ajouté{learned > 1 ? 's' : ''} aux mots à revoir)</p>{/if}
{#if error}<p class="err" role="alert">{error}</p>{/if}

<div class="sugg">{#each suggestions as s}<button class="btn sg" onclick={() => send(s)}>{s}</button>{/each}</div>
<form onsubmit={(e) => { e.preventDefault(); void send(input) }}>
  <input bind:value={input} placeholder="Écris ta réponse en anglais…" aria-label="Ta réponse" autocomplete="off" />
  <button class="btn btn-primary" type="submit">Envoyer</button>
</form>
<button class="btn" onclick={onDone}>‹ Retour</button>

<style>
  .log { display: flex; flex-direction: column; gap: 8px; }
  .log p { margin: 0; padding: 10px 12px; max-width: 88%; border: 1px solid var(--line); font-size: 19px; }
  .assistant { background: #4fd8ff12; align-self: flex-start; }
  .user { align-self: flex-end; background: #4ade8018; border-color: var(--ok) !important; }
  .corr { margin: 0 0 6px; } .corr b { color: var(--ok); } s { color: var(--err); }
  .amb { color: var(--c2); font-size: 12px; } .err { color: var(--err); margin: 0; }
  .sugg { display: grid; gap: 8px; }
  .sg { text-transform: none; letter-spacing: 0; font-family: var(--font-ui); font-size: 18px; justify-content: flex-start; }
  form { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
  input { min-height: 48px; background: #04111a; color: var(--text); border: 1px solid var(--c); padding: 0 12px; font: inherit; }
  form .btn-primary { width: auto; min-height: 48px; }
</style>
