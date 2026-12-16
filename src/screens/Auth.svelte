<script lang="ts">
  import Panel from '../components/Panel.svelte'
  import { onMount } from 'svelte'
  import { getSyncOwner, login, register, type UserInfo } from '../lib/account'
  import { ApiError } from '../lib/api'
  import { guard } from '../lib/busy'

  let { onDone, onSkip }: { onDone: (u: UserInfo) => void; onSkip: () => void } = $props()
  let mode = $state<'login' | 'register'>('login')
  let owner = $state<string | null>(null)
  onMount(async () => { owner = await getSyncOwner() })
  let pseudo = $state(''), password = $state(''), invite = $state(''), error = $state('')

  const submit = guard(async () => {
    error = ''
    try {
      onDone(mode === 'login' ? await login(pseudo, password) : await register(pseudo, password, invite))
    } catch (e) {
      const err = e as ApiError
      error = err.status === 429 && err.retryAfter ? `${err.message} (dans ${Math.ceil(err.retryAfter / 60)} min)` : err.message
    }
  })
</script>

<Panel title={mode === 'login' ? 'Connexion' : 'Créer un compte'}>
  <div class="row" role="tablist">
    <button class="btn btn-lg" class:on={mode === 'login'} onclick={() => { mode = 'login'; error = '' }}>Connexion</button>
    <button class="btn btn-lg" class:on={mode === 'register'} onclick={() => { mode = 'register'; error = '' }}>Nouveau compte</button>
  </div>
  <form class="stack" onsubmit={(e) => { e.preventDefault(); void submit() }}>
    <label class="field">Pseudo<input bind:value={pseudo} autocomplete="username" autocapitalize="none" spellcheck="false" required /></label>
    <label class="field">Mot de passe (8 caractères minimum)<input type="password" bind:value={password} autocomplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
    {#if mode === 'register'}
      <label class="field">Code d'invitation<input bind:value={invite} autocomplete="off" autocapitalize="none" required /></label>
    {/if}
    {#if error}<p class="msg-err" role="alert">{error}</p>{/if}
    <button class="btn btn-primary" type="submit">{mode === 'login' ? 'Se connecter' : 'Créer mon compte'}</button>
  </form>
</Panel>
{#if owner}<p class="muted">Cet appareil affiche la progression du compte « {owner} ». Te connecter avec un autre compte la remplace par celle de ce compte ; elle reste intacte sur « {owner} ».</p>{/if}
<p class="muted">Un compte garde ta progression sur tous tes appareils et te permet de défier tes amis. Tu peux aussi jouer sans compte.</p>
<button class="btn btn-lg" onclick={onSkip}>Continuer sans compte</button>

<style>
  .on { background: var(--on); color: var(--hi); }
</style>
