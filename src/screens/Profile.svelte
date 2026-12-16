<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { changePassword, deleteAccount, logout, updateProfile, type UserInfo } from '../lib/account'
  import { AVATARS } from '../lib/avatars'
  import { guard } from '../lib/busy'
  import { DEFAULT_LANGS, LANGS, LANG_INFO, type Lang } from '../content/types'
  import { getEnabledLangs, setEnabledLangs } from '../lib/progress'
  import { syncNow } from '../lib/sync'

  type Nav = 'stats' | 'friends' | 'leaderboard' | 'admin'
  let { user, status, onDone, onNav, onUser, onLogout, onLangs }: {
    user: UserInfo; status: string; onDone: () => void; onNav: (s: Nav) => void
    onUser: (u: UserInfo) => void; onLogout: () => void; onLangs: (l: Lang[]) => void
  } = $props()

  let enabled = $state<Lang[]>([...DEFAULT_LANGS])
  let msg = $state(''), err = $state('')
  let current = $state(''), next = $state(''), delPw = $state('')

  onMount(async () => { enabled = await getEnabledLangs() })

  const run = (f: () => Promise<string | void>) => guard(async () => {
    msg = ''; err = ''
    try { msg = (await f()) ?? '' } catch (e) { err = (e as Error).message }
  })

  const pickAvatar = (id: string) => run(async () => { onUser(await updateProfile({ avatar: id })) })()
  const setVisible = (v: boolean) => run(async () => { onUser(await updateProfile({ visible: v })); return v ? 'Tes amis voient tes stats.' : 'Tes amis ne te voient plus.' })()
  const toggleLang = (l: Lang) => run(async () => {
    const list = enabled.includes(l) ? enabled.filter((x) => x !== l) : [...enabled, l]
    await setEnabledLangs(list)
    enabled = await getEnabledLangs()
    onLangs(enabled)
    void syncNow()
  })()
  const savePassword = run(async () => {
    await changePassword(current, next)
    current = ''; next = ''
    return 'Mot de passe changé. Tes autres appareils doivent se reconnecter.'
  })
  const doLogout = run(async () => { await logout(); onLogout() })
  const doDelete = run(async () => {
    if (!confirm('Supprimer ton compte efface tes données du serveur et tes amitiés. Ta progression reste sur cet appareil. Continuer ?')) return
    await deleteAccount(delPw)
    onLogout()
  })
</script>

<Panel title="Profil · {user.pseudo}">
  <p class="muted">{status}</p>
  <div class="avatars" role="group" aria-label="Avatar">
    {#each AVATARS as a}
      <button class="av" class:on={user.avatar === a.id} aria-pressed={user.avatar === a.id} aria-label={a.label} onclick={() => pickAvatar(a.id)}>{a.emoji}</button>
    {/each}
  </div>
  <label class="row chk"><input type="checkbox" checked={user.visible} onchange={(e) => setVisible((e.target as HTMLInputElement).checked)} /> Visible par mes amis (stats et classement)</label>
</Panel>

<Panel title="Langues à travailler">
  <div class="row">
    {#each LANGS as l}
      <label class="chk"><input type="checkbox" checked={enabled.includes(l)} onchange={() => toggleLang(l)} /> {LANG_INFO[l].flag} {LANG_INFO[l].name}</label>
    {/each}
  </div>
  <p class="muted">Seules ces langues apparaissent sur l'accueil. Ta progression dans les autres est conservée.</p>
</Panel>

<Panel title="Thème">
  <p class="muted">Bientôt : Japon, Italie, holographique, jeu vidéo…</p>
</Panel>

<Panel title="Mon espace">
  <div class="stack">
    <button class="btn btn-lg" onclick={() => onNav('stats')}>📊 Mes stats</button>
    <button class="btn btn-lg" onclick={() => onNav('friends')}>👥 Amis</button>
    <button class="btn btn-lg" onclick={() => onNav('leaderboard')}>🏆 Classement</button>
    {#if user.isAdmin}<button class="btn btn-lg" onclick={() => onNav('admin')}>🛠 Administration</button>{/if}
  </div>
</Panel>

<Panel title="Mot de passe">
  <form class="stack" onsubmit={(e) => { e.preventDefault(); void savePassword() }}>
    <label class="field">Actuel<input type="password" bind:value={current} autocomplete="current-password" required /></label>
    <label class="field">Nouveau (8 caractères minimum)<input type="password" bind:value={next} autocomplete="new-password" required /></label>
    <button class="btn btn-lg" type="submit">Changer le mot de passe</button>
  </form>
</Panel>

{#if msg}<p class="msg-ok" role="status">{msg}</p>{/if}
{#if err}<p class="msg-err" role="alert">{err}</p>{/if}

<Panel title="Compte">
  <div class="stack">
    <button class="btn btn-lg" onclick={doLogout}>Se déconnecter</button>
    <label class="field">Mot de passe pour supprimer le compte<input type="password" bind:value={delPw} autocomplete="current-password" /></label>
    <button class="btn btn-lg danger" onclick={doDelete} disabled={!delPw}>Supprimer mon compte</button>
  </div>
</Panel>

<button class="btn btn-lg" onclick={onDone}>‹ Retour</button>

<style>
  .avatars { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin: 10px 0; }
  .av { min-height: 48px; font-size: 24px; background: var(--input-bg); border: 1px solid var(--line); color: var(--text); }
  .av.on { border-color: var(--c2); background: var(--amber-bg); }
  .chk { font-size: 16px; display: flex; gap: 8px; align-items: center; min-height: 44px; }
  .chk input { width: 22px; height: 22px; accent-color: var(--c); }
  .danger { border-color: var(--err); color: var(--err); }
</style>
