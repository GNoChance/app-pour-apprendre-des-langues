<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from './components/Panel.svelte'
  import Home from './screens/Home.svelte'
  import Session from './screens/Session.svelte'
  import Review from './screens/Review.svelte'
  import Settings from './screens/Settings.svelte'
  import { db, requestPersistence } from './lib/db'
  import { unlockAudio } from './lib/audio'

  let screen = $state<'home' | 'session' | 'review' | 'settings'>('home')
  let ready = $state(false)
  let error = $state('')

  onMount(async () => {
    try {
      await db.open()
      void requestPersistence()
      ready = true
    } catch {
      error = "Le stockage du navigateur est indisponible (mode privé ?). La progression ne pourra pas être sauvegardée."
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
    <Home onPlay={go('session')} onReview={go('review')} onSettings={go('settings')} />
  {:else if screen === 'session'}
    <Session onDone={go('home')} />
  {:else if screen === 'review'}
    <Review onDone={go('home')} />
  {:else}
    <Settings onDone={go('home')} />
  {/if}
</main>

<style>
  main { max-width: 480px; margin: 0 auto; padding: 16px; padding-top: max(16px, env(safe-area-inset-top)); display: flex; flex-direction: column; gap: 14px; min-height: 100dvh; }
</style>
