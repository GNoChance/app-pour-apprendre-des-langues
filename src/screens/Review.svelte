<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { dueCards, reviewCard } from '../lib/srs'
  import { findAnyPhrase } from '../lib/extra'
  import { playPhrase } from '../lib/audio'
  import { guard } from '../lib/busy'
  import { getVoiceRate } from '../lib/progress'
  import type { Phrase } from '../content/types'

  let { onDone }: { onDone: () => void } = $props()
  let queue = $state<Phrase[]>([])
  let shown = $state(false)
  let rateVoice = 0.9

  onMount(async () => {
    rateVoice = await getVoiceRate()
    const found = await Promise.all((await dueCards()).map((id) => findAnyPhrase(id)))
    queue = found.filter((p): p is Phrase => !!p)
  })
  const cur = $derived(queue[0])
  const rate = guard(async (r: 'again' | 'good') => { await reviewCard(cur.id, r); shown = false; queue = queue.slice(1) })
</script>

{#if cur}
  <Panel title="À revoir · {queue.length}">
    <p class="fr">{cur.fr}</p>
    {#if shown}<p class="en">{cur.en}</p>{/if}
  </Panel>
  <button class="btn" onclick={() => { shown = true; void playPhrase(cur, { rate: rateVoice }) }}>🔊 Voir et écouter</button>
  <div class="row">
    <button class="btn" onclick={() => rate('again')}>✗ Raté</button>
    <button class="btn btn-primary" onclick={() => rate('good')}>✓ Su</button>
  </div>
{:else}
  <Panel title="Révision"><p>Tout est à jour.</p></Panel>
{/if}
<button class="btn" onclick={onDone}>‹ Retour</button>

<style>
  .fr { font-size: 22px; margin: 0; color: var(--title); }
  .en { font-size: 24px; color: var(--c); margin: 8px 0 0; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
