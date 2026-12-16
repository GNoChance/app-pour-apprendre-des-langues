<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import ProfileCard from '../components/ProfileCard.svelte'
  import { describeError, getStats, type Profile } from '../lib/social'

  let { onDone }: { onDone: () => void } = $props()
  let p = $state<Profile | null>(null), error = $state('')
  onMount(async () => { try { p = await getStats() } catch (e) { error = describeError(e) } })
</script>

<Panel title="Mes stats">
  {#if p}<ProfileCard {p} />{:else if error}<p class="msg-err" role="alert">{error}</p>{:else}<p class="muted">Chargement…</p>{/if}
</Panel>
<button class="btn btn-lg" onclick={onDone}>‹ Retour</button>
