<script lang="ts">
  import { onMount } from 'svelte'
  import Panel from '../components/Panel.svelte'
  import Orbit from '../components/Orbit.svelte'
  import { getXp, getLevel, getCefr } from '../lib/progress'
  import { AID_LABEL, CEFRS, CEFR_LABEL, LANG_INFO, type Cefr, type Lang, type Level } from '../content/types'
  import { avatarOf } from '../lib/avatars'
  import type { UserInfo } from '../lib/account'
  import { acquiredCount } from '../lib/srs'
  import { duePhrases } from '../lib/extra'
  import { scenariosAt } from '../content'
  import { getStamps, bossIdAt, bossUnlocked, isUnlocked } from '../lib/journey'

  let { lang, langs, user, onProfile, onLang, onPlay, onChat, onReview, onSettings }: { lang: Lang; langs: Lang[]; user: UserInfo | null; onProfile: () => void; onLang: (l: Lang) => void; onPlay: (run: { id: string; lang: Lang }) => void; onChat: (run: { id: string; lang: Lang }) => void; onReview: () => void; onSettings: () => void } = $props()
  let xp = $state(0), level = $state<Level>('A0'), cefr = $state<Cefr>('A1'), view = $state<Cefr>('A1'), acquired = $state(0), due = $state(0), stamps = $state<string[]>([]), selected = $state('')
  const scenarios = $derived(scenariosAt(lang, view))
  const boss = $derived(bossIdAt(lang, view))
  function pickInitial() {
    const cur = scenarios.find((s) => isUnlocked(scenarios, stamps, s.id) && !stamps.includes(s.id))
    selected = cur?.id ?? (bossUnlocked(scenarios, stamps) ? boss : (scenarios[0]?.id ?? ''))
  }
  function pickView(c: Cefr) { view = c; pickInitial() }

  onMount(async () => {
    xp = await getXp(); level = await getLevel(lang); acquired = await acquiredCount(); due = (await duePhrases()).length
    stamps = await getStamps()
    cefr = await getCefr(lang); view = cefr
    pickInitial()
  })
  const lvlXp = $derived(xp % 1000)
  const empty = $derived(xp === 0 && acquired === 0 && stamps.length === 0)
  const label = $derived(selected === boss ? 'Boss : test voyage' : (scenarios.find((s) => s.id === selected)?.title ?? ''))
</script>

<button class="btn btn-lg who" onclick={onProfile}>{user ? `${avatarOf(user.avatar).emoji} ${user.pseudo}` : '👤 Se connecter'}</button>

<div class="langs" role="group" aria-label="Langue apprise" style="grid-template-columns: repeat({langs.length}, 1fr)">{#each langs as l}<button class="btn" class:on={l === lang} onclick={() => onLang(l)} aria-pressed={l === lang}>{LANG_INFO[l].flag} {LANG_INFO[l].name}</button>{/each}</div>

<Panel title="Pilote · niveau {Math.floor(xp / 1000) + 1}">
  <div class="hud mono"><span>XP {lvlXp} / 1000</span><span>{view} · {CEFR_LABEL[view]} · aide : {AID_LABEL[level]}</span></div>
  <div class="bar"><i style="width:{lvlXp / 10}%"></i></div>
</Panel>

<div class="cefrs" role="group" aria-label="Niveau de langue">{#each CEFRS as c}<button class="btn" class:on={c === view} disabled={CEFRS.indexOf(c) > CEFRS.indexOf(cefr)} aria-pressed={c === view} onclick={() => pickView(c)}>{c}</button>{/each}</div>

<Orbit {scenarios} {stamps} {selected} {boss} onSelect={(id) => (selected = id)} />

<div class="pass" aria-label="Passeport">{#each scenarios as s}<span class:off={!stamps.includes(s.id)}>{s.icon}</span>{/each}<span class:off={!stamps.includes(boss)}>👹</span></div>
<p class="muted center">{acquired} phrase{acquired > 1 ? 's' : ''} que tu sais dire seul</p>

<button class="btn btn-primary" onclick={() => onPlay({ id: selected, lang })} disabled={!selected}>▶ Jouer : {label}</button>
<button class="btn" onclick={() => onChat({ id: selected, lang })} disabled={!selected || selected === boss}>💬 Parler à l'IA</button>
<button class="btn" onclick={onReview} disabled={due === 0}>{due === 0 ? 'Rien à revoir' : `${due} mot${due > 1 ? 's' : ''} à revoir · 1 min`}</button>
<button class="btn" onclick={onSettings}>{empty ? '⚙ Réglages · restaurer une sauvegarde' : '⚙ Réglages'}</button>

<style>
  .who { justify-self: end; }
  .cefrs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .cefrs .btn { min-height: 44px; padding: 6px 0; }
  .cefrs .on { background: var(--on); color: var(--hi); }
  .langs { display: grid; gap: 6px; }
  .langs .btn { padding: 8px 4px; font-size: 11px; }
  .langs .on { background: var(--on); color: var(--hi); }
  .hud { display: flex; justify-content: space-between; font-size: 12px; color: var(--c2); }
  .bar { height: 8px; border: 1px solid var(--c); margin-top: 6px; }
  .bar i { display: block; height: 100%; background: linear-gradient(90deg, color-mix(in srgb, var(--c) 40%, transparent), var(--c)); box-shadow: 0 0 8px var(--c); }
  .pass { display: flex; gap: 10px; justify-content: center; font-size: 26px; }
  .off { opacity: 0.2; filter: grayscale(1); }
  .center { text-align: center; margin: 0; }
</style>
