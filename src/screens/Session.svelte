<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { listScenarios } from '../content'
  import { startSession, scoreStep, comboAfter, hintAvailable, type StepState } from '../lib/session'
  import { getLevel, getVoiceRate, addXp } from '../lib/progress'
  import { reviewCard } from '../lib/srs'
  import { playPhrase } from '../lib/audio'
  import { guard } from '../lib/busy'

  let { onDone }: { onDone: () => void } = $props()
  let steps = $state<StepState[]>([])
  let i = $state(0)
  let xp = $state(0), combo = $state(0), clean = $state(0)
  let rate = 0.9
  let hintShown = $state(false), revealed = $state(false), finished = $state(false)

  onMount(async () => {
    steps = startSession(listScenarios()[0], await getLevel())
    rate = await getVoiceRate()
  })

  const step = $derived(steps[i])
  const showEn = $derived(!!step && (step.mode === 'give' || revealed))
  const listen = () => step && playPhrase(step.phrase, { rate })

  function repeat() { step.used.repeated = true; void listen() }
  function hint() { step.used.hint = true; hintShown = true }
  function unknown() { step.used.unknown = true; revealed = true; void listen() }

  const done = guard(async (easy: boolean) => {
    const { rating, xp: gain } = scoreStep(step.used, easy)
    combo = comboAfter(combo, rating)
    if (rating === 'good' || rating === 'easy') clean++
    const earned = gain + (combo >= 3 ? 5 : 0)
    xp += earned
    await reviewCard(step.phrase.id, rating)
    await addXp(earned)
    hintShown = false; revealed = false
    if (i + 1 >= steps.length) finished = true; else i++
  })
</script>

{#if finished}
  <Panel title="Étape terminée">
    <h1 class="hud-title">Aéroport</h1>
    <p class="big">+{xp} XP · {clean}/{steps.length} sans aide</p>
  </Panel>
  <button class="btn btn-primary" onclick={onDone}>▶ Continuer</button>
{:else if step}
  <div class="top mono"><span>◢ {i + 1}/{steps.length}</span><span class="amb">{combo >= 3 ? `COMBO ×${combo}` : ''}</span><span>⚡ {xp}</span></div>
  <Panel title="Transmission entrante">
    <p class="en">{showEn ? step.phrase.en : '· · ·'}</p>
    <p class="muted fr">{step.phrase.fr}</p>
    {#if step.mode === 'hint' && hintShown}<p class="mono amb">{step.phrase.hint}</p>{/if}
    {#if step.mode === 'free' && !revealed}<p class="mono muted">Dis la phrase à voix haute.</p>{/if}
  </Panel>
  <button class="btn" onclick={listen}>🔊 Écouter</button>
  <button class="btn btn-primary" onclick={() => done(false)}>✓ Je l'ai dit</button>
  <div class="help">
    <button class="btn" onclick={repeat}>⟲ Répéter</button>
    <button class="btn" onclick={hint} disabled={!hintAvailable(step)}>◢ Indice</button>
    <button class="btn" onclick={unknown}>? Je ne sais pas</button>
  </div>
  {#if revealed}<button class="btn" onclick={() => done(false)}>Suite ›</button>{/if}
  {#if step.mode !== 'give'}<button class="btn easy" onclick={() => done(true)}>Facile</button>{/if}
  <button class="btn" onclick={onDone}>‹ Quitter (l'XP gagnée est gardée)</button>
{/if}

<style>
  .top { display: flex; justify-content: space-between; font-size: 12px; color: var(--c); }
  .amb { color: var(--c2); }
  .en { font-size: 26px; line-height: 1.25; color: var(--title); margin: 0 0 6px; }
  .fr { margin: 0; }
  .help { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .help .btn { padding: 8px 4px; font-size: 11px; }
  .easy { opacity: 0.8; }
  .big { font-size: 22px; margin: 8px 0 0; color: var(--title); }
</style>
