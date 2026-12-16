<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import { getLevel, setLevel, getVoiceRate, setVoiceRate, getTheme, setTheme } from '../lib/progress'
  import { applyTheme, THEMES, type ThemeDef } from '../lib/themes'
  import { exportProgress, importProgress } from '../lib/export'
  import { saveBackup } from '../lib/backup'
  import { AID_LABEL, LANG_INFO, LEVELS, type Lang, type Level } from '../content/types'
  import { scenariosFor } from '../content'
  import { warmAudio } from '../lib/audio'

  let { lang, onDone, onPlacement }: { lang: Lang; onDone: () => void; onPlacement: () => void } = $props()
  let dl = $state('')
  async function download() {
    const files = [...new Set(scenariosFor(lang).flatMap((s) => s.variants.A0.map((p) => p.audio)))]
    dl = `Téléchargement de ${files.length} audios…`
    const ok = await warmAudio(files)
    dl = ok === files.length ? `Terminé : ${ok} audios disponibles hors ligne.` : `${ok}/${files.length} audios téléchargés : vérifie le réseau et réessaie.`
  }
  let level = $state<Level>('A0'), rate = $state(0.9), msg = $state(''), theme = $state('holo-cyan')
  const groups = [...new Set(THEMES.map((t) => t.group))]

  onMount(async () => { level = await getLevel(lang); rate = await getVoiceRate(); theme = await getTheme() })
  async function pick(t: ThemeDef) { theme = t.id; applyTheme(t.id); await setTheme(t.id) }
  const swatch = (t: ThemeDef) => `background:${t.vars.bg};border-color:${t.vars.c}`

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

<Panel title="Aide · {LANG_INFO[lang].name}">
  <div class="seg">{#each LEVELS as l}<button class="btn" class:on={level === l} onclick={() => { level = l; void setLevel(l, lang) }}>{AID_LABEL[l]}</button>{/each}</div>
  <p class="muted">Guidé : la phrase est donnée · Indices : un début de phrase sur demande · Libre : tu la dis de mémoire. L'aide s'ajuste toute seule selon tes résultats.</p>
  <button class="btn" onclick={onPlacement}>↻ Refaire le test de placement</button>
</Panel>
<Panel title="Apparence">
  {#each groups as g}
    <p class="muted grp">{g}</p>
    <div class="themes">
      {#each THEMES.filter((t) => t.group === g) as t}
        <button class="theme" class:sel={theme === t.id} style={swatch(t)} aria-pressed={theme === t.id} onclick={() => pick(t)}>
          <b><i style="background:{t.vars['panel-a']}"></i><i style="background:{t.vars.c}"></i><i style="background:{t.vars.c2}"></i></b>
          <span style="color:{t.vars.title};font-family:{t.vars['font-ui']}">{t.name}</span>
        </button>
      {/each}
    </div>
  {/each}
</Panel>
<Panel title="Vitesse de la voix : {rate.toFixed(1)}×">
  <input type="range" min="0.6" max="1.2" step="0.1" bind:value={rate} onchange={() => setVoiceRate(rate)} aria-label="Vitesse de la voix" />
</Panel>
<Panel title="Hors ligne · {LANG_INFO[lang].name}">
  <button class="btn" onclick={download}>⇩ Télécharger tous les audios</button>
  {#if dl}<p class="mono amb" role="status">{dl}</p>{/if}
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
  .seg { display: grid; grid-auto-flow: column; gap: 8px; }
  .on { background: var(--on); color: var(--hi); }
  .grp { margin: 10px 0 4px; font-size: 16px; }
  .themes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .theme { display: grid; gap: 6px; justify-items: center; padding: 8px 4px; min-height: 76px; border: 1px solid; cursor: pointer; border-radius: 8px; }
  .theme b { display: flex; gap: 4px; }
  .theme i { display: inline-block; width: 18px; height: 18px; border-radius: 50%; border: 1px solid #8884; }
  .theme { grid-auto-flow: row; }
  .theme span { font-size: 15px; line-height: 1.1; text-align: center; }
  .theme.sel { outline: 3px solid var(--c2); outline-offset: 2px; }
  .amb { color: var(--c2); font-size: 13px; }
  input[type='range'] { width: 100%; min-height: 48px; accent-color: var(--c); }
</style>
