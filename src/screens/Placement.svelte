<script lang="ts">
  import Panel from '../components/Panel.svelte'
  import { scenariosFor } from '../content'
  import { buildPlacement, levelFromPlacement, PLACEMENT_SIZE } from '../lib/level'
  import { playPhrase } from '../lib/audio'
  import { setLevel, setPlaced } from '../lib/progress'
  import { guard } from '../lib/busy'
  import type { Lang, Level } from '../content/types'

  let { lang, onDone }: { lang: Lang; onDone: () => void } = $props()
  const items = buildPlacement(scenariosFor(lang).flatMap((s) => s.variants.A0))
  let i = $state(0), correct = $state(0), result = $state<Level | null>(null)

  const answer = guard(async (idx: number | null) => {
    if (idx !== null && idx === items[i].answerIndex) correct++
    if (i + 1 >= items.length) {
      result = levelFromPlacement(correct, items.length)
      await setLevel(result, lang)
      await setPlaced(lang)
    } else i++
  })
  const skip = guard(async () => { await setPlaced(lang); onDone() })
</script>

{#if result}
  <Panel title="Niveau estimé"><h1 class="hud-title">{result}</h1><p class="muted">{correct}/{PLACEMENT_SIZE} compris. Le niveau s'ajuste ensuite tout seul ; tu peux le changer dans les réglages.</p></Panel>
  <button class="btn btn-primary" onclick={onDone}>▶ Commencer</button>
{:else}
  <p class="mono muted">◢ Test de placement · {i + 1}/{items.length}</p>
  <Panel title="Écoute, puis choisis le sens">
    <button class="btn" onclick={() => playPhrase(items[i].phrase)}>🔊 Écouter</button>
  </Panel>
  {#each items[i].options as opt, k}
    <button class="btn opt" onclick={() => answer(k)}>{opt}</button>
  {/each}
  <button class="btn" onclick={() => answer(null)}>Je n'ai pas compris</button>
  <button class="btn" onclick={skip}>Passer le test</button>
{/if}

<style>
  .opt { text-transform: none; letter-spacing: 0; font-family: var(--font-ui); font-size: 18px; justify-content: flex-start; text-align: left; }
</style>
