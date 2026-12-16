<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import Bubble from '../components/Bubble.svelte'
  import { scenariosFor, scenariosAt } from '../content'
  import { scoreStep, comboAfter, hintAvailable } from '../lib/session'
  import { startMission, bossMission, type MissionStep } from '../lib/mission'
  import { getLevel, getVoiceRate, addXp } from '../lib/progress'
  import { reviewCard } from '../lib/srs'
  import { completeRun, bossCefr, cefrAfter, getStamps } from '../lib/journey'
  import { recordRun, getHistory, nextLevel } from '../lib/level'
  import { setLevel, getCefr, setCefr } from '../lib/progress'
  import { AID_LABEL, CEFR_LABEL, LANG_INFO, type Cefr, type Lang, type Level } from '../content/types'
  import { playPhrase, stopAudio, unlockAudio } from '../lib/audio'
  import { guard } from '../lib/busy'
  import { listenOnce, similarity, speechSupported, MATCH_THRESHOLD } from '../lib/speech'

  let { run, onDone }: { run: { id: string; lang: Lang }; onDone: () => void } = $props()
  let level = $state<Level>('A0'), title = $state(''), stamp = $state(false), newLevel = $state<Level | null>(null), newCefr = $state<Cefr | null>(null)
  let steps = $state<MissionStep[]>([])
  let avatar = $state('👹'), started = $state(false), picked = $state<number | null>(null)
  let alive = true, now: HTMLElement | undefined = $state()
  let i = $state(0)
  let xp = $state(0), combo = $state(0), clean = $state(0)
  let rate = 0.9
  let micOk = $state(speechSupported()), listening = $state(false), heard = $state(''), micMsg = $state('')
  let hintShown = $state(false), revealed = $state(false), finished = $state(false)

  onMount(async () => {
    level = await getLevel(run.lang)
    rate = await getVoiceRate()
    const all = scenariosFor(run.lang)
    if (isBoss) { const c = bossCefr(run.id); title = `Boss · niveau ${c}`; steps = bossMission(scenariosAt(run.lang, c)) }
    else { const sc = all.find((s) => s.id === run.id) ?? all[0]; title = sc.title; avatar = sc.icon; steps = startMission(sc, level) }
  })

  const isBoss = run.id.startsWith('boss')
  const step = $derived(steps[i])
  const showEn = $derived(!!step && (step.mode === 'give' || revealed))
  const listen = () => step && playPhrase(step.phrase, { rate })
  const replay = (s: MissionStep) => playPhrase(s.phrase, { rate })
  onDestroy(() => { alive = false; stopAudio() })

  /** La réplique du personnage se lance seule ; on amène l'étape courante à l'écran. */
  async function arrive() {
    await tick()
    if (!alive || finished) return
    now?.scrollIntoView({ block: 'nearest' })
    if (step?.role === 'other') void listen()
  }
  /** Un double toucher ne doit pas tomber sur les boutons de l'étape suivante. */
  let shownAt = 0
  const tooSoon = () => Date.now() - shownAt < 350
  function enter() { unlockAudio(); shownAt = Date.now(); started = true; void arrive() }

  function hint() { step.used.hint = true; hintShown = true }
  function unknown() { step.used.unknown = true; revealed = true; void listen() }

  async function score(current: MissionStep, easy: boolean) {
    const { rating, xp: gain } = scoreStep(current.used, easy)
    combo = comboAfter(combo, rating)
    if (rating === 'good' || rating === 'easy') clean++
    const earned = gain + (combo >= 3 ? 5 : 0)
    xp += earned
    await reviewCard(current.phrase.id, rating)
    await addXp(earned, run.lang)
  }

  async function advance() {
    hintShown = false; revealed = false; picked = null; heard = ''; micMsg = ''
    if (i + 1 >= steps.length) await finish()
    else { shownAt = Date.now(); i++; await arrive() }
  }

  /** Ma réplique est dite (ou « je ne sais pas ») : on note et on avance. */
  const done = guard(async (easy: boolean) => {
    if (!step || step.role !== 'me' || tooSoon()) return
    await score(step, easy)
    await advance()
  })

  /** Réplique du personnage : un seul choix, noté tout de suite ; « Suite » fait avancer. */
  const choose = guard(async (k: number) => {
    if (!step || step.role !== 'other' || picked !== null || tooSoon()) return
    picked = k
    shownAt = Date.now()
    step.used.unknown = k !== step.answerIndex
    await score(step, false)
  })
  const next = guard(async () => { if (picked !== null && !tooSoon()) await advance() })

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
{:else if step && !started}
  <Panel title="Mission">
    <h1 class="hud-title">{title}</h1>
    <p class="muted">Écoute ton interlocuteur, puis réponds-lui. {steps.length} répliques.</p>
  </Panel>
  <button class="btn btn-primary" onclick={enter}>▶ Entrer dans la scène</button>
  <button class="btn" onclick={onDone}>‹ Retour</button>
{:else if step}
  <div class="top mono"><span>◢ {i + 1}/{steps.length}</span><span class="amb">{combo >= 3 ? `COMBO ×${combo}` : ''}</span><span>⚡ {xp}</span></div>
  <div class="route" role="progressbar" aria-label="Avancée dans la scène" aria-valuemin="0" aria-valuemax={steps.length} aria-valuenow={i}><i style="width: {(i / steps.length) * 100}%"></i></div>

  {#each steps.slice(0, i) as past (past.phrase.id)}
    <Bubble role={past.role} {avatar}>
      <button class="said" onclick={() => replay(past)} title="Réécouter">
        <span class="en" dir={LANG_INFO[run.lang].rtl ? 'rtl' : 'auto'}>{past.phrase.en}</span>
        <span class="muted">{past.phrase.fr}</span>
      </button>
    </Bubble>
  {/each}

  {#key step.phrase.id}
    <div class="now" bind:this={now}>
      {#if step.role === 'other'}
        <Bubble role="other" {avatar}>
          {#if picked === null}
            <p class="en">· · ·</p>
            <p class="muted">Qu'est-ce qu'on te dit ?</p>
          {:else}
            <p class="en" dir={LANG_INFO[run.lang].rtl ? 'rtl' : 'auto'}>{step.phrase.en}</p>
            {#if step.phrase.rom}<p class="mono amb rom">{step.phrase.rom}</p>{/if}
            <p class="muted" role="status">{picked === step.answerIndex ? '✓' : 'C’était :'} {step.phrase.fr}</p>
          {/if}
        </Bubble>
        <button class="btn" onclick={listen}>🔊 Réécouter</button>
        {#each step.options as opt, k}
          <button class="btn choice" class:good={picked !== null && k === step.answerIndex} class:bad={picked === k && k !== step.answerIndex} disabled={picked !== null} onclick={() => choose(k)}>{opt}</button>
        {/each}
        {#if picked !== null}<button class="btn btn-primary" onclick={next}>Suite ›</button>{/if}
      {:else}
        <Bubble role="me" {avatar}>
          <p class="mono muted">À toi :</p>
          <p class="fr">{step.phrase.fr}</p>
          {#if showEn}
            <p class="en" dir={LANG_INFO[run.lang].rtl ? 'rtl' : 'auto'}>{step.phrase.en}</p>
            {#if step.phrase.rom}<p class="mono amb rom">{step.phrase.rom}</p>{/if}
          {/if}
          {#if step.mode === 'hint' && hintShown}<p class="mono amb">{step.phrase.hint}</p>{/if}
        </Bubble>
        {#if heard}<p class="mono amb">J'ai entendu : « {heard} »</p>{/if}
        {#if micMsg}<p class="mono muted" role="status">{micMsg}</p>{/if}
        {#if micOk}<button class="mic" onclick={speak} disabled={listening} aria-label={listening ? "J'écoute" : 'Parler'}>{listening ? '…' : '🎙'}</button>{/if}
        <button class="btn btn-primary" onclick={() => done(false)}>{revealed ? 'Suite ›' : "✓ Je l'ai dit"}</button>
        <div class="help">
          <button class="btn" onclick={listen}>🔊 Écouter</button>
          <button class="btn" onclick={hint} disabled={!hintAvailable(step)}>◢ Indice</button>
          <button class="btn" onclick={unknown}>? Je ne sais pas</button>
        </div>
        {#if step.mode !== 'give' && !revealed}<button class="btn easy" onclick={() => done(true)}>Facile</button>{/if}
      {/if}
    </div>
  {/key}
  <button class="btn" onclick={onDone}>‹ Quitter (l'XP gagnée est gardée)</button>
{/if}

<style>
  .top { display: flex; justify-content: space-between; font-size: 12px; color: var(--c); }
  .amb { color: var(--c2); }
  .en { display: block; font-size: 22px; line-height: 1.3; color: var(--title); margin: 0; }
  .fr { margin: 0; font-size: 18px; }
  .now :global(p) { margin: 0 0 4px; }
  .route { height: 6px; border: 1px solid var(--line); }
  .route i { display: block; height: 100%; background: var(--c2); transition: width 0.4s; }
  .now { display: grid; gap: 10px; }
  .said { display: grid; gap: 2px; text-align: left; background: none; border: 0; padding: 0; color: inherit; font: inherit; min-height: 44px; }
  .said .en { font-size: 17px; }
  .choice { font-size: 16px; min-height: 48px; text-transform: none; letter-spacing: normal; font-family: var(--font-ui); }
  .choice.good { border-color: var(--ok); background: var(--ok-bg); color: var(--ok); opacity: 1; }
  .choice.bad { border-color: var(--err); }
  .mic { justify-self: center; width: 88px; height: 88px; border-radius: 50%; border: 2px solid var(--c); background: var(--btn-strong); box-shadow: var(--btn-shadow); font-size: 34px; color: var(--hi); }
  .help { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .help .btn { padding: 8px 4px; font-size: 11px; }
  .easy { opacity: 0.8; }
  .ok { color: var(--ok); font-size: 22px; margin: 8px 0 0; }
  .big { font-size: 22px; margin: 8px 0 0; color: var(--title); }
</style>
