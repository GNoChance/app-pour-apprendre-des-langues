<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { getLevel, setLevel, getVoiceRate, setVoiceRate } from '../lib/progress'
  import { exportProgress, importProgress } from '../lib/export'
  import { saveBackup } from '../lib/backup'
  import { getAiConfig, setAiConfig } from '../lib/ai'
  import { LANG_INFO, LEVELS, type Lang, type Level } from '../content/types'

  let { lang, onDone }: { lang: Lang; onDone: () => void } = $props()
  let level = $state<Level>('A0'), rate = $state(0.9), msg = $state('')
  let aiUrl = $state(''), aiToken = $state('')

  onMount(async () => { level = await getLevel(lang); rate = await getVoiceRate(); const c = await getAiConfig(); aiUrl = c.url; aiToken = c.token })
  async function saveAi() { await setAiConfig({ url: aiUrl, token: aiToken }); msg = 'Réglages IA enregistrés (jamais inclus dans la sauvegarde).' }

  async function doExport() {
    const r = await saveBackup(await exportProgress(), `holo-voyage-${new Date().toISOString().slice(0, 10)}.json`)
    msg = r === 'cancelled' ? 'Export annulé.' : r === 'shared' ? 'Sauvegarde envoyée via le partage.' : 'Fichier téléchargé : vérifie le dossier Téléchargements.'
  }
  async function doImport(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (!confirm('Importer remplace toute ta progression actuelle. Continuer ?')) { (e.target as HTMLInputElement).value = ''; return }
    try { await importProgress(await file.text()); level = await getLevel(lang); rate = await getVoiceRate(); msg = 'Progression importée.' } catch (err) { msg = (err as Error).message }
  }
</script>

<Panel title="Niveau · {LANG_INFO[lang].name}">
  <div class="seg">{#each LEVELS as l}<button class="btn" class:on={level === l} onclick={() => { level = l; void setLevel(l, lang) }}>{l}</button>{/each}</div>
  <p class="muted">A0 : la phrase est donnée · A1 : indices · A2 : libre.</p>
</Panel>
<Panel title="Vitesse de la voix : {rate.toFixed(1)}×">
  <input type="range" min="0.6" max="1.2" step="0.1" bind:value={rate} onchange={() => setVoiceRate(rate)} aria-label="Vitesse de la voix" />
</Panel>
<Panel title="Conversation IA">
  <label class="field">Adresse du proxy<input bind:value={aiUrl} placeholder="https://…workers.dev/chat" autocomplete="off" /></label>
  <label class="field">Jeton<input type="password" bind:value={aiToken} autocomplete="off" /></label>
  <button class="btn" onclick={saveAi}>Enregistrer</button>
</Panel>
<Panel title="Sauvegarde">
  <div class="seg">
    <button class="btn" onclick={doExport}>⇩ Exporter</button>
    <label class="btn">⇧ Importer<input type="file" accept="application/json,.json" onchange={doImport} hidden /></label>
  </div>
  {#if msg}<p class="mono amb" role="status">{msg}</p>{/if}
</Panel>
<button class="btn" onclick={onDone}>‹ Retour</button>

<style>
  .field { display: grid; gap: 4px; margin-bottom: 8px; font-size: 14px; color: var(--muted); }
  .field input { min-height: 48px; background: #04111a; color: var(--text); border: 1px solid var(--line); padding: 0 12px; font: inherit; font-size: 16px; }
  .seg { display: grid; grid-auto-flow: column; gap: 8px; }
  .on { background: #4fd8ff55; color: var(--hi); }
  .amb { color: var(--c2); font-size: 13px; }
  input[type='range'] { width: 100%; min-height: 48px; accent-color: var(--c); }
</style>
