<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from './components/Panel.svelte'
  import Home from './screens/Home.svelte'
  import Session from './screens/Session.svelte'
  import Review from './screens/Review.svelte'
  import Settings from './screens/Settings.svelte'
  import Placement from './screens/Placement.svelte'
  import Chat from './screens/Chat.svelte'
  import Auth from './screens/Auth.svelte'
  import Profile from './screens/Profile.svelte'
  import Stats from './screens/Stats.svelte'
  import Friends from './screens/Friends.svelte'
  import Leaderboard from './screens/Leaderboard.svelte'
  import Admin from './screens/Admin.svelte'
  import { getAccount, fetchMe, type UserInfo } from './lib/account'
  import { startAutoSync, syncNow, type SyncResult } from './lib/sync'
  import { getCefr, getEnabledLangs, getLang, getTheme, isPlaced, setLang } from './lib/progress'
  import { applyTheme } from './lib/themes'
  import { DEFAULT_LANGS, type Lang } from './content/types'
  import { db, requestPersistence } from './lib/db'
  import { unlockAudio, warmAudio } from './lib/audio'
  import { scenariosAt } from './content'

  type Screen = 'home' | 'session' | 'review' | 'settings' | 'placement' | 'chat' | 'auth' | 'profile' | 'stats' | 'friends' | 'leaderboard' | 'admin'
  let screen = $state<Screen>('home')
  let user = $state<UserInfo | null>(null)
  let langs = $state<Lang[]>([...DEFAULT_LANGS])
  let status = $state('Non synchronisé')
  let refresh = $state(0)
  let run = $state<{ id: string; lang: Lang }>({ id: '', lang: 'en' })
  let lang = $state<Lang>('en')
  let ready = $state(false)
  let error = $state('')

  onMount(async () => {
    try {
      await db.open()
      void requestPersistence()
      await settle()
      // Précharge seulement les audios du niveau actuel de chaque langue activée (le reste : réglages > hors ligne, ou à la demande).
      const files: string[] = []
      for (const l of langs) { const c = await getCefr(l); files.push(...scenariosAt(l, c).flatMap((s) => s.variants.A0.map((p) => p.audio))) }
      void warmAudio([...new Set(files)])
      ready = true
      if (await getAccount()) {
        void fetchMe().then((u) => (user = u)).catch(() => {})
        stopSync = startAutoSync(onSync)
      }
    } catch (e) {
      error = `Impossible de démarrer : ${(e as Error).message}. Si le message parle de stockage, le mode privé est peut-être actif.`
    }
  })

  let stopSync = () => {}
  const onSync = (r: SyncResult) => {
    status = r.ok ? `Synchronisé à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : r.reason === 'offline' ? 'Hors ligne : synchro à la reconnexion' : r.reason === 'unauthorized' ? 'Session expirée : reconnecte-toi' : 'Synchro impossible pour le moment'
    if (r.ok) void settle().then(() => { if (screen === 'home') refresh++ })
    if (!r.ok && r.reason === 'unauthorized') user = null
  }
  /** Relit langue, langues activées et placement après un démarrage ou une synchro. */
  async function settle() {
    langs = await getEnabledLangs()
    lang = await getLang()
    applyTheme(await getTheme())
    if (!langs.includes(lang)) { lang = langs[0]; await setLang(lang) }
    if (screen === 'home' && !(await isPlaced(lang))) screen = 'placement'
  }
  async function authed(u: UserInfo) {
    user = u
    stopSync(); stopSync = startAutoSync(onSync)
    status = 'Synchronisation…'
    screen = 'home'
    await settle() // un autre compte a pu remplacer la progression locale
    refresh++
    onSync(await syncNow())
  }
  function loggedOut() {
    stopSync(); stopSync = () => {}
    user = null; status = 'Non synchronisé'; screen = 'home'
  }
  async function pickLang(l: Lang) {
    lang = l
    await setLang(l)
    screen = (await isPlaced(l)) ? 'home' : 'placement'
  }
  const go = (s: Screen) => () => { unlockAudio(); screen = s }
</script>

<main>
  {#if error}
    <Panel title="Erreur"><p>{error}</p></Panel>
  {:else if !ready}
    <p class="muted">Chargement…</p>
  {:else if screen === 'home'}
    {#key `${lang}-${refresh}`}<Home {lang} {langs} {user} onProfile={go(user ? 'profile' : 'auth')} onLang={pickLang} onPlay={(r) => { unlockAudio(); run = r; screen = 'session' }} onChat={(r) => { unlockAudio(); run = r; screen = 'chat' }} onReview={go('review')} onSettings={go('settings')} />{/key}
  {:else if screen === 'session'}
    {#key run.id}<Session {run} onDone={() => { screen = 'home'; if (user) void syncNow().then(onSync) }} />{/key}
  {:else if screen === 'review'}
    <Review onDone={go('home')} />
  {:else if screen === 'auth'}
    <Auth onDone={authed} onSkip={go('home')} />
  {:else if screen === 'profile' && user}
    <Profile {user} {status} onDone={go('home')} onNav={(s) => go(s)()} onUser={(u) => (user = u)} onLogout={loggedOut} onLangs={async (l) => { langs = l; if (!l.includes(lang)) await pickLang(l[0]) }} />
  {:else if screen === 'stats'}
    <Stats onDone={go('profile')} />
  {:else if screen === 'friends'}
    <Friends onDone={go('profile')} />
  {:else if screen === 'leaderboard'}
    <Leaderboard onDone={go('profile')} />
  {:else if screen === 'admin' && user?.isAdmin}
    <Admin onDone={go('profile')} />
  {:else if screen === 'chat'}
    <Chat {run} onDone={go('home')} />
  {:else if screen === 'placement'}
    {#key lang}<Placement {lang} onDone={go('home')} />{/key}
  {:else}
    <Settings {lang} onDone={go('home')} onPlacement={go('placement')} />
  {/if}
</main>

<style>
  main { max-width: 480px; margin: 0 auto; padding: 16px; padding-top: max(16px, env(safe-area-inset-top)); display: flex; flex-direction: column; gap: 14px; min-height: 100dvh; }
</style>
