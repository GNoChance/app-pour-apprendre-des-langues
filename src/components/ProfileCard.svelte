<script lang="ts">
  import { avatarOf } from '../lib/avatars'
  import { LANG_INFO, type Lang } from '../content/types'
  import type { Profile } from '../lib/social'
  let { p }: { p: Profile } = $props()
  const name = (l: string) => (l in LANG_INFO ? `${LANG_INFO[l as Lang].flag} ${LANG_INFO[l as Lang].name}` : l)
</script>

<div class="head"><span class="av">{avatarOf(p.avatar).emoji}</span><strong>{p.pseudo}</strong></div>
<div class="grid mono">
  <span>XP total</span><b>{p.xpTotal}</b>
  <span>XP de la semaine</span><b>{p.xpWeek}</b>
  <span>Jours actifs cette semaine</span><b>{p.activeDaysWeek} / 7</b>
</div>
{#each p.langs as l}
  <div class="lang"><b>{name(l.lang)}</b> · niveau {l.cefr ?? 'A1'} · {l.stamps} tampon{l.stamps > 1 ? 's' : ''} · {l.acquired} phrase{l.acquired > 1 ? 's' : ''} acquise{l.acquired > 1 ? 's' : ''}</div>
{:else}
  <p class="muted">Pas encore de progression : lance une première étape !</p>
{/each}

<style>
  .head { display: flex; gap: 10px; align-items: center; font-size: 20px; margin-bottom: 8px; }
  .av { font-size: 32px; }
  .grid { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; font-size: 16px; margin-bottom: 10px; }
  .lang { font-size: 16px; padding: 8px 0; border-top: 1px solid var(--line); }
</style>
