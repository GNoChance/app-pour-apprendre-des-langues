<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import ProfileCard from '../components/ProfileCard.svelte'
  import { avatarOf } from '../lib/avatars'
  import { guard } from '../lib/busy'
  import { answerFriend, describeError, getFriendProfile, getFriends, removeFriend, requestFriend, type Friends, type Profile } from '../lib/social'

  let { onDone }: { onDone: () => void } = $props()
  let data = $state<Friends>({ friends: [], incoming: [], outgoing: [] })
  let pseudo = $state(''), msg = $state(''), error = $state('')
  let card = $state<Profile | null>(null), cardPseudo = $state('')

  async function load() { try { data = await getFriends() } catch (e) { error = describeError(e) } }
  onMount(load)

  const run = (f: () => Promise<string | void>) => guard(async () => {
    msg = ''; error = ''
    try { msg = (await f()) ?? ''; await load() } catch (e) { error = describeError(e) }
  })
  const add = run(async () => { const p = pseudo.trim(); if (!p) return; await requestFriend(p); pseudo = ''; return 'Demande envoyée si ce pseudo existe.' })
  const answer = (p: string, ok: boolean) => run(async () => { await answerFriend(p, ok) })()
  const remove = (p: string) => run(async () => { if (confirm(`Retirer ${p} de tes amis ?`)) { await removeFriend(p); card = null } })()
  const open = guard(async (p: string) => {
    error = ''; cardPseudo = p; card = null
    try { card = await getFriendProfile(p) } catch { error = `Le profil de ${p} n'est pas disponible (masqué ou ami retiré).`; cardPseudo = '' }
  })
</script>

{#if data.incoming.length}
  <Panel title="Demandes reçues">
    {#each data.incoming as f}
      <div class="line"><span>{avatarOf(f.avatar).emoji} {f.pseudo}</span>
        <span class="row"><button class="btn btn-lg" onclick={() => answer(f.pseudo, true)}>Accepter</button><button class="btn btn-lg" onclick={() => answer(f.pseudo, false)}>Refuser</button></span></div>
    {/each}
  </Panel>
{/if}

<Panel title="Mes amis">
  {#each data.friends as f}
    <div class="line"><button class="btn btn-lg who" onclick={() => open(f.pseudo)}>{avatarOf(f.avatar).emoji} {f.pseudo}</button>
      <button class="btn btn-lg" aria-label="Retirer {f.pseudo}" onclick={() => remove(f.pseudo)}>✕</button></div>
  {:else}
    <p class="muted">Pas encore d'amis : ajoute un pseudo ci-dessous.</p>
  {/each}
  {#if data.outgoing.length}<p class="muted">En attente : {data.outgoing.map((o) => o.pseudo).join(', ')}</p>{/if}
</Panel>

{#if card}
  <Panel title="Fiche de {cardPseudo}"><ProfileCard p={card} /></Panel>
{/if}

<Panel title="Ajouter un ami">
  <form class="stack" onsubmit={(e) => { e.preventDefault(); void add() }}>
    <label class="field">Son pseudo exact<input bind:value={pseudo} autocapitalize="none" autocomplete="off" spellcheck="false" /></label>
    <button class="btn btn-lg" type="submit">Envoyer la demande</button>
  </form>
</Panel>

{#if msg}<p class="msg-ok" role="status">{msg}</p>{/if}
{#if error}<p class="msg-err" role="alert">{error}</p>{/if}
<button class="btn btn-lg" onclick={onDone}>‹ Retour</button>

<style>
  .line { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; font-size: 16px; }
  .who { flex: 1; text-align: left; }
</style>
