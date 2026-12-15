<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from './components/Panel.svelte'
  import Home from './screens/Home.svelte'
  import Session from './screens/Session.svelte'
  import Review from './screens/Review.svelte'
  import Settings from './screens/Settings.svelte'
  import Placement from './screens/Placement.svelte'
  import Chat from './screens/Chat.svelte'
  import { getLang, isPlaced, setLang } from './lib/progress'
  import type { Lang } from './content/types'
  import { db, requestPersistence } from './lib/db'
  import { unlockAudio, warmAudio } from './lib/audio'
  import { listScenarios } from './content'

  let screen = $state<'home' | 'session' | 'review' | 'settings' | 'placement' | 'chat'>('home')
  let run = $state<{ id: string; lang: Lang }>({ id: '', lang: 'en' })
  let lang = $state<Lang>('en')
  let ready = $state(false)
  let error = $state('')

  onMount(async () => {
    try {
      await db.open()
      void requestPersistence()
      const files = listScenarios().flatMap((s) => Object.values(s.variants).flat().map((p) => p.audio))
      void warmAudio([...new Set(files)])
      lang = await getLang()
      if (!(await isPlaced(lang))) screen = 'placement'
      ready = true
    } catch (e) {
      error = `Impossible de démarrer : ${(e as Error).message}. Si le message parle de stockage, le mode privé est peut-être actif.`
    }
  })

  async function pickLang(l: Lang) {
    lang = l
    await setLang(l)
    screen = (await isPlaced(l)) ? 'home' : 'placement'
  }
  const go = (s: typeof screen) => () => { unlockAudio(); screen = s }
</script>

<main>
  {#if error}
    <Panel title="Erreur"><p>{error}</p></Panel>
  {:else if !ready}
    <p class="muted">Chargement…</p>
  {:else if screen === 'home'}
    {#key lang}<Home {lang} onLang={pickLang} onPlay={(r) => { unlockAudio(); run = r; screen = 'session' }} onChat={(r) => { unlockAudio(); run = r; screen = 'chat' }} onReview={go('review')} onSettings={go('settings')} />{/key}
  {:else if screen === 'session'}
    {#key run.id}<Session {run} onDone={go('home')} />{/key}
  {:else if screen === 'review'}
    <Review onDone={go('home')} />
  {:else if screen === 'chat'}
    <Chat {run} onDone={go('home')} />
  {:else if screen === 'placement'}
    {#key lang}<Placement {lang} onDone={go('home')} />{/key}
  {:else}
    <Settings {lang} onDone={go('home')} />
  {/if}
</main>

<style>
  main { max-width: 480px; margin: 0 auto; padding: 16px; padding-top: max(16px, env(safe-area-inset-top)); display: flex; flex-direction: column; gap: 14px; min-height: 100dvh; }
</style>
