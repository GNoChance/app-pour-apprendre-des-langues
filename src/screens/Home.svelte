<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { getXp, getLevel } from '../lib/progress'
  import { acquiredCount, dueCards } from '../lib/srs'
  import { listScenarios } from '../content'

  let { onPlay, onReview, onSettings }: { onPlay: () => void; onReview: () => void; onSettings: () => void } = $props()
  let xp = $state(0), level = $state('A0'), acquired = $state(0), due = $state(0)
  const scenario = listScenarios()[0]

  onMount(async () => {
    xp = await getXp(); level = await getLevel(); acquired = await acquiredCount(); due = (await dueCards()).length
  })
  const lvlXp = $derived(xp % 1000)
</script>

<Panel title="Pilote · niveau {Math.floor(xp / 1000) + 1}">
  <div class="hud mono"><span>XP {lvlXp} / 1000</span><span>LANGUE {level}</span></div>
  <div class="bar"><i style="width:{lvlXp / 10}%"></i></div>
</Panel>

<Panel title="Bilan">
  <p class="big">{acquired} phrase{acquired > 1 ? 's' : ''} que tu sais dire seul</p>
</Panel>

<button class="btn" onclick={onReview} disabled={due === 0}>{due === 0 ? 'Rien à revoir' : `${due} mot${due > 1 ? 's' : ''} à revoir · 1 min`}</button>
<button class="btn btn-primary" onclick={onPlay}>▶ Jouer : {scenario.title} · 5 min</button>
<button class="btn" onclick={onSettings}>⚙ Réglages</button>

<style>
  .hud { display: flex; justify-content: space-between; font-size: 12px; color: var(--c2); }
  .bar { height: 8px; border: 1px solid var(--c); margin-top: 6px; }
  .bar i { display: block; height: 100%; background: linear-gradient(90deg, #4fd8ff66, var(--c)); box-shadow: 0 0 8px var(--c); }
  .big { margin: 0; font-size: 22px; color: var(--title); }
</style>
