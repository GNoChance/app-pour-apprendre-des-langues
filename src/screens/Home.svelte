<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import Orbit from '../components/Orbit.svelte'
  import { getXp, getLevel } from '../lib/progress'
  import { acquiredCount } from '../lib/srs'
  import { duePhrases } from '../lib/extra'
  import { listScenarios } from '../content'
  import { getStamps, BOSS_ID, bossUnlocked, isUnlocked } from '../lib/journey'

  let { onPlay, onChat, onReview, onSettings }: { onPlay: (run: { id: string }) => void; onChat: (run: { id: string }) => void; onReview: () => void; onSettings: () => void } = $props()
  let xp = $state(0), level = $state('A0'), acquired = $state(0), due = $state(0), stamps = $state<string[]>([]), selected = $state('')
  const scenarios = listScenarios()

  onMount(async () => {
    xp = await getXp(); level = await getLevel(); acquired = await acquiredCount(); due = (await duePhrases()).length
    stamps = await getStamps()
    const cur = scenarios.find((s) => isUnlocked(scenarios, stamps, s.id) && !stamps.includes(s.id))
    selected = cur?.id ?? (bossUnlocked(scenarios, stamps) ? BOSS_ID : scenarios[0].id)
  })
  const lvlXp = $derived(xp % 1000)
  const empty = $derived(xp === 0 && acquired === 0 && stamps.length === 0)
  const label = $derived(selected === BOSS_ID ? 'Boss : test voyage' : (scenarios.find((s) => s.id === selected)?.title ?? ''))
</script>

<Panel title="Pilote · niveau {Math.floor(xp / 1000) + 1}">
  <div class="hud mono"><span>XP {lvlXp} / 1000</span><span>LANGUE {level}</span></div>
  <div class="bar"><i style="width:{lvlXp / 10}%"></i></div>
</Panel>

<Orbit {scenarios} {stamps} {selected} onSelect={(id) => (selected = id)} />

<div class="pass" aria-label="Passeport">{#each scenarios as s}<span class:off={!stamps.includes(s.id)}>{s.icon}</span>{/each}<span class:off={!stamps.includes(BOSS_ID)}>👹</span></div>
<p class="muted center">{acquired} phrase{acquired > 1 ? 's' : ''} que tu sais dire seul</p>

<button class="btn btn-primary" onclick={() => onPlay({ id: selected })} disabled={!selected}>▶ Jouer : {label}</button>
<button class="btn" onclick={() => onChat({ id: selected })} disabled={!selected || selected === BOSS_ID}>💬 Parler à l'IA</button>
<button class="btn" onclick={onReview} disabled={due === 0}>{due === 0 ? 'Rien à revoir' : `${due} mot${due > 1 ? 's' : ''} à revoir · 1 min`}</button>
<button class="btn" onclick={onSettings}>{empty ? '⚙ Réglages · restaurer une sauvegarde' : '⚙ Réglages'}</button>

<style>
  .hud { display: flex; justify-content: space-between; font-size: 12px; color: var(--c2); }
  .bar { height: 8px; border: 1px solid var(--c); margin-top: 6px; }
  .bar i { display: block; height: 100%; background: linear-gradient(90deg, #4fd8ff66, var(--c)); box-shadow: 0 0 8px var(--c); }
  .pass { display: flex; gap: 10px; justify-content: center; font-size: 26px; }
  .off { opacity: 0.2; filter: grayscale(1); }
  .center { text-align: center; margin: 0; }
</style>
