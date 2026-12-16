<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { avatarOf } from '../lib/avatars'
  import { describeError, getLeaderboard, type Row } from '../lib/social'

  let { onDone }: { onDone: () => void } = $props()
  let scope = $state<'week' | 'total'>('week'), rows = $state<Row[]>([]), error = $state(''), loaded = $state(false)

  async function load() {
    error = ''; loaded = false
    try { rows = (await getLeaderboard(scope)).rows } catch (e) { error = describeError(e) }
    loaded = true
  }
  onMount(load)
  const pick = (s: 'week' | 'total') => { scope = s; void load() }
</script>

<Panel title="Classement entre amis">
  <div class="row">
    <button class="btn btn-lg" class:on={scope === 'week'} onclick={() => pick('week')}>Cette semaine</button>
    <button class="btn btn-lg" class:on={scope === 'total'} onclick={() => pick('total')}>Total</button>
  </div>
  {#if scope === 'week'}<p class="muted">Le classement de la semaine repart à zéro chaque lundi.</p>{/if}
  {#if error}<p class="msg-err" role="alert">{error}</p>
  {:else if !loaded}<p class="muted">Chargement…</p>
  {:else}
    <ol>
      {#each rows as r, i}
        <li class:me={r.me}><span class="rk">{i + 1}</span><span class="nm">{avatarOf(r.avatar).emoji} {r.pseudo}{r.me ? ' (toi)' : ''}</span><b>{r.xp} XP</b></li>
      {/each}
    </ol>
    {#if rows.length <= 1}<p class="muted">Ajoute des amis pour les défier !</p>{/if}
  {/if}
</Panel>
<button class="btn btn-lg" onclick={onDone}>‹ Retour</button>

<style>
  .on { background: var(--on); color: var(--hi); }
  ol { list-style: none; padding: 0; margin: 8px 0 0; display: grid; gap: 6px; }
  li { display: grid; grid-template-columns: 28px 1fr auto; gap: 8px; align-items: center; font-size: 18px; padding: 6px 8px; border: 1px solid var(--line); }
  li.me { border-color: var(--c2); background: var(--amber-bg); }
  .rk { font-family: var(--font-mono); color: var(--c); }
</style>
