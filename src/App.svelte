<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from './components/Panel.svelte'
  import Home from './screens/Home.svelte'
  import Session from './screens/Session.svelte'
  import Review from './screens/Review.svelte'
  import Settings from './screens/Settings.svelte'
  import Placement from './screens/Placement.svelte'
  import Chat from './screens/Chat.svelte'
  import { isPlaced } from './lib/progress'
  import { db, requestPersistence } from './lib/db'
  import { unlockAudio, warmAudio } from './lib/audio'
  import { listScenarios } from './content'

  let screen = $state<'home' | 'session' | 'review' | 'settings' | 'placement' | 'chat'>('home')
  let run = $state({ id: '' })
  let ready = $state(false)
  let error = $state('')

  onMount(async () => {
    try {
      await db.open()
      void requestPersistence()
      const files = listScenarios().flatMap((s) => Object.values(s.variants).flat().map((p) => p.audio))
      void warmAudio([...new Set(files)])
      if (!(await isPlaced())) screen = 'placement'
      ready = true
    } catch (e) {
      error = `Impossible de démarrer : ${(e as Error).message}. Si le message parle de stockage, le mode privé est peut-être actif.`
    }
  })

  const go = (s: typeof screen) => () => { unlockAudio(); screen = s }
</script>

<main>
  {#if error}
    <Panel title="Erreur"><p>{error}</p></Panel>
  {:else if !ready}
    <p class="muted">Chargement…</p>
  {:else if screen === 'home'}
    <Home onPlay={(r) => { unlockAudio(); run = r; screen = 'session' }} onChat={(r) => { unlockAudio(); run = r; screen = 'chat' }} onReview={go('review')} onSettings={go('settings')} />
  {:else if screen === 'session'}
    {#key run.id}<Session {run} onDone={go('home')} />{/key}
  {:else if screen === 'review'}
    <Review onDone={go('home')} />
  {:else if screen === 'chat'}
    <Chat {run} onDone={go('home')} />
  {:else if screen === 'placement'}
    <Placement onDone={go('home')} />
  {:else}
    <Settings onDone={go('home')} />
  {/if}
</main>

<style>
  main { max-width: 480px; margin: 0 auto; padding: 16px; padding-top: max(16px, env(safe-area-inset-top)); display: flex; flex-direction: column; gap: 14px; min-height: 100dvh; }
</style>
