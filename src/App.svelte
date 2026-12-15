<script lang="ts">
  import Panel from './components/Panel.svelte'
</script>

<main>
  <Panel title="Pilote">
    <h1 class="hud-title">Holo · Voyage</h1>
    <p class="muted">Apprends l'anglais, étape par étape.</p>
  </Panel>
</main>

<style>
  main { max-width: 480px; margin: 0 auto; padding: 16px; padding-top: max(16px, env(safe-area-inset-top)); }
</style>
