<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { scenariosFor, scenariosAt } from '../content'
  import { startSession, scoreStep, comboAfter, hintAvailable, type StepState } from '../lib/session'
  import { getLevel, getVoiceRate, addXp } from '../lib/progress'
  import { reviewCard } from '../lib/srs'
  import { completeRun, buildBoss, bossCefr, cefrAfter, getStamps } from '../lib/journey'
  import { recordRun, getHistory, nextLevel } from '../lib/level'
  import { setLevel, getCefr, setCefr } from '../lib/progress'
  import { AID_LABEL, CEFR_LABEL, LANG_INFO, type Cefr, type Lang, type Level } from '../content/types'
  import { playPhrase } from '../lib/audio'
  import { guard } from '../lib/busy'
  import { listenOnce, similarity, speechSupported, MATCH_THRESHOLD } from '../lib/speech'

  let { run, onDone }: { run: { id: string; lang: Lang }; onDone: () => void } = $props()
  let level = $state<Level>('A0'), title = $state(''), stamp = $state(false), newLevel = $state<Level | null>(null), newCefr = $state<Cefr | null>(null)
  let steps = $state<StepState[]>([])
  let i = $state(0)
  let xp = $state(0), combo = $state(0), clean = $state(0)
  let rate = 0.9
  let micOk = $state(speechSupported()), listening = $state(false), heard = $state(''), micMsg = $state('')
  let hintShown = $state(false), revealed = $state(false), finished = $state(false)

  onMount(async () => {
    level = await getLevel(run.lang)
    rate = await getVoiceRate()
    const all = scenariosFor(run.lang)
    if (isBoss) { const c = bossCefr(run.id); title = `Boss · niveau ${c}`; steps = buildBoss(scenariosAt(run.lang, c)) }
    else { const sc = all.find((s) => s.id === run.id) ?? all[0]; title = sc.title; steps = startSession(sc, level) }
  })

  const isBoss = run.id.startsWith('boss')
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
    await addXp(earned, run.lang)
    hintShown = false; revealed = false
    if (i + 1 >= steps.length) await finish(); else i++
  })

  async function speak() {
    if (listening) return
    listening = true; heard = ''; micMsg = ''
    const s = step
    try {
      heard = await listenOnce(run.lang)
      if (step !== s) { heard = ''; return }
      if (similarity(step.phrase.en, heard, !!LANG_INFO[run.lang].chars) >= MATCH_THRESHOLD) { heard = ''; await done(false) }
      else { step.used.repeated = true; micMsg = 'Pas tout à fait : réécoute et réessaie.' }
    } catch (e) {
      const code = (e as Error).message
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'unsupported') { micOk = false; micMsg = "Micro indisponible : utilise « Je l'ai dit »." }
      else micMsg = "Je n'ai rien entendu, réessaie."
    } finally { listening = false }
  }

  async function finish() {
    stamp = await completeRun(run.id, clean, steps.length)
    if (stamp) {
      const c = await getCefr(run.lang)
      const nc = cefrAfter(c, scenariosAt(run.lang, c), await getStamps(), run.lang)
      if (nc !== c) { await setCefr(nc, run.lang); newCefr = nc }
    }
    if (!isBoss) {
      await recordRun({ level, clean, total: steps.length }, run.lang)
      const nl = nextLevel(await getHistory(run.lang), level)
      if (nl !== level) { await setLevel(nl, run.lang); newLevel = nl }
    }
    finished = true
  }
</script>

{#if finished}
  <Panel title="Étape terminée">
    <h1 class="hud-title">{title}</h1>
    <p class="big">+{xp} XP · {clean}/{steps.length} sans aide</p>
    {#if stamp}<p class="ok">🛂 Tampon gagné !</p>{:else}<p class="muted">Il faut 80 % sans aide pour le tampon : rejoue pour l'obtenir.</p>{/if}
    {#if newCefr}<p class="ok">🎓 Nouveau niveau : {newCefr} · {CEFR_LABEL[newCefr]} !</p>{/if}
    {#if newLevel}<p class="amb">Aide : {AID_LABEL[newLevel]}</p>{/if}
  </Panel>
  <button class="btn btn-primary" onclick={onDone}>▶ Continuer</button>
{:else if step}
  <div class="top mono"><span>◢ {i + 1}/{steps.length}</span><span class="amb">{combo >= 3 ? `COMBO ×${combo}` : ''}</span><span>⚡ {xp}</span></div>
  <Panel title="Transmission entrante">
    <p class="en" dir={LANG_INFO[run.lang].rtl ? 'rtl' : 'auto'}>{showEn ? step.phrase.en : '· · ·'}</p>
    {#if showEn && step.phrase.rom}<p class="mono amb rom">{step.phrase.rom}</p>{/if}
    <p class="muted fr">{step.phrase.fr}</p>
    {#if step.mode === 'hint' && hintShown}<p class="mono amb">{step.phrase.hint}</p>{/if}
    {#if step.mode === 'free' && !revealed}<p class="mono muted">Dis la phrase à voix haute.</p>{/if}
  </Panel>
  <button class="btn" onclick={listen}>🔊 Écouter</button>
  {#if micOk}<button class="btn" onclick={speak} disabled={listening}>🎙 {listening ? "J'écoute…" : 'Parler'}</button>{/if}
  {#if heard}<p class="mono amb">J'ai entendu : « {heard} »</p>{/if}
  {#if micMsg}<p class="mono muted" role="status">{micMsg}</p>{/if}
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
  .ok { color: var(--ok); font-size: 22px; margin: 8px 0 0; }
  .big { font-size: 22px; margin: 8px 0 0; color: var(--title); }
</style>
