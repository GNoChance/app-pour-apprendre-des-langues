<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { guard } from '../lib/busy'
  import { adminPatch, adminReset, adminUsers, describeError, type AdminUser } from '../lib/social'

  let { onDone }: { onDone: () => void } = $props()
  let users = $state<AdminUser[]>([]), error = $state(''), msg = $state('')
  let quotas = $state<Record<string, number>>({})

  async function load() {
    try { users = (await adminUsers()).users; quotas = Object.fromEntries(users.map((u) => [u.pseudo, u.aiQuota])) } catch (e) { error = describeError(e) }
  }
  onMount(load)
  const run = (f: () => Promise<string | void>) => guard(async () => {
    msg = ''; error = ''
    try { msg = (await f()) ?? ''; await load() } catch (e) { error = describeError(e) }
  })
  const saveQuota = (u: AdminUser) => run(async () => { await adminPatch(u.pseudo, { aiQuota: Number(quotas[u.pseudo]) }); return `Quota de ${u.pseudo} : ${quotas[u.pseudo]} messages IA par jour.` })()
  const toggle = (u: AdminUser) => run(async () => { await adminPatch(u.pseudo, { disabled: !u.disabled }); return u.disabled ? `${u.pseudo} réactivé.` : `${u.pseudo} désactivé.` })()
  const reset = (u: AdminUser) => run(async () => {
    if (!confirm(`Réinitialiser le mot de passe de ${u.pseudo} ? Ses appareils seront déconnectés.`)) return
    return `Mot de passe provisoire de ${u.pseudo} : ${await adminReset(u.pseudo)} (à lui transmettre, il ne sera plus affiché).`
  })()
</script>

<Panel title="Administration">
  {#each users as u}
    <div class="user" class:off={u.disabled}>
      <b>{u.pseudo}</b> <span class="muted">· {u.xpTotal} XP{u.disabled ? ' · désactivé' : ''}</span>
      <div class="row">
        <label class="q">IA/jour <input type="number" min="0" max="1000" bind:value={quotas[u.pseudo]} /></label>
        <button class="btn btn-lg" onclick={() => saveQuota(u)}>OK</button>
      </div>
      <div class="row">
        <button class="btn btn-lg" onclick={() => reset(u)}>Mot de passe</button>
        <button class="btn btn-lg" onclick={() => toggle(u)}>{u.disabled ? 'Réactiver' : 'Désactiver'}</button>
      </div>
    </div>
  {/each}
</Panel>
{#if msg}<p class="msg-ok" role="status">{msg}</p>{/if}
{#if error}<p class="msg-err" role="alert">{error}</p>{/if}
<button class="btn btn-lg" onclick={onDone}>‹ Retour</button>

<style>
  .user { padding: 10px 0; border-top: 1px solid var(--line); display: grid; gap: 8px; font-size: 16px; }
  .off { opacity: 0.6; }
  .q { display: flex; gap: 8px; align-items: center; }
  .q input { width: 90px; min-height: 48px; background: var(--input-bg); color: var(--text); border: 1px solid var(--line); padding: 0 8px; font-size: 16px; }
</style>
