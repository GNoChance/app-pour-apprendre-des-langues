<script lang="ts">
  import type { Scenario } from '../content/types'
  import { isUnlocked, bossUnlocked } from '../lib/journey'

  let { scenarios, stamps, selected, boss, onSelect }: { scenarios: Scenario[]; stamps: string[]; selected: string; boss: string; onSelect: (id: string) => void } = $props()

  const pos = (i: number, n: number) => {
    const a = ((-90 + (360 / n) * i) * Math.PI) / 180
    return { left: 50 + 38 * Math.cos(a), top: 50 + 38 * Math.sin(a) }
  }
  const current = $derived(scenarios.find((s) => isUnlocked(scenarios, stamps, s.id) && !stamps.includes(s.id))?.id)
  const bossOpen = $derived(bossUnlocked(scenarios, stamps))
</script>

<div class="orbit" role="group" aria-label="Carte du voyage">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <ellipse cx="50" cy="50" rx="38" ry="38" fill="none" style="stroke: var(--line)" stroke-width="0.4" />
    <ellipse cx="50" cy="50" rx="22" ry="22" fill="none" style="stroke: var(--line); opacity: 0.6" stroke-width="0.3" />
  </svg>
  <button class="core" class:open={bossOpen} class:sel={selected === boss} disabled={!bossOpen} onclick={() => onSelect(boss)} aria-label="Boss : test voyage">
    <span>👹</span><small>BOSS</small>
  </button>
  {#each scenarios as s, i (s.id)}
    {@const p = pos(i, scenarios.length)}
    {@const open = isUnlocked(scenarios, stamps, s.id)}
    <button class="node" class:done={stamps.includes(s.id)} class:now={current === s.id} class:sel={selected === s.id}
      style="left:{p.left}%;top:{p.top}%" disabled={!open} onclick={() => onSelect(s.id)} aria-label={s.title}>
      <span>{s.icon}</span><small>{s.title}</small>
    </button>
  {/each}
</div>

<style>
  .orbit { position: relative; width: 100%; aspect-ratio: 1 / 1; max-height: 56dvh; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  button { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 2px; background: none; border: 0; color: var(--text); padding: 0; cursor: pointer; min-width: 48px; min-height: 48px; }
  button span { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 24px; border: 2px solid var(--node-line); background: var(--panel-b); }
  button small { font-family: var(--font-mono); font-size: 10px; color: var(--muted); max-width: 84px; text-align: center; line-height: 1.2; }
  button:disabled { opacity: 0.4; cursor: default; }
  .done span { border-color: var(--ok); box-shadow: 0 0 10px var(--ok); }
  .now span { border-color: var(--c2); box-shadow: 0 0 14px var(--c2); animation: pulse 1.6s infinite; }
  .sel span { outline: 2px solid var(--c); outline-offset: 3px; }
  .core { left: 50%; top: 50%; }
  .core span { width: 68px; height: 68px; font-size: 30px; border-radius: 6px; transform: rotate(45deg); border-color: var(--err); }
  .core span { display: grid; place-items: center; }
  .core.open span { box-shadow: 0 0 14px var(--err); }
  @keyframes pulse { 50% { box-shadow: 0 0 22px var(--c2); } }
  @media (prefers-reduced-motion: reduce) { .now span { animation: none; } }
</style>
