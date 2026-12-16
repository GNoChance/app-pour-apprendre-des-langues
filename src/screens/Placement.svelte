<script lang="ts">
  import Panel from '../components/Panel.svelte'
  import { scenariosFor } from '../content'
  import { aidFor, buildBank, nextQuestion, PLACEMENT_MAX, recordAnswer, resultOf, startPlacement, type PlacementQuestion } from '../lib/placement'
  import { playPhrase } from '../lib/audio'
  import { setCefr, setLevel, setPlaced } from '../lib/progress'
  import { guard } from '../lib/busy'
  import { AID_LABEL, CEFRS, CEFR_LABEL, LANG_INFO, type Cefr, type Lang } from '../content/types'

  let { lang, onDone }: { lang: Lang; onDone: () => void } = $props()
  const bank = buildBank(scenariosFor(lang))
  let st = $state(startPlacement())
  let q = $state<PlacementQuestion>(nextQuestion(startPlacement(), bank))
  let result = $state<Cefr | null>(null)
  // Dès B2 on affiche le texte : l'écoute seule devient un test de rapidité, pas de compréhension.
  const showText = $derived(CEFRS.indexOf(q.cefr) >= CEFRS.indexOf('B2'))

  const answer = guard(async (idx: number | null) => {
    st = recordAnswer(st, q, idx !== null && idx === q.answerIndex)
    if (st.done) {
      result = resultOf(st)
      await setCefr(result, lang)
      await setLevel(aidFor(result), lang)
      await setPlaced(lang)
    } else q = nextQuestion(st, bank)
  })
  const skip = guard(async () => { await setPlaced(lang); onDone() })
</script>

{#if result}
  <Panel title="Niveau estimé"><h1 class="hud-title">{result} · {CEFR_LABEL[result]}</h1><p class="muted">Aide de départ : {AID_LABEL[aidFor(result)]}. Le niveau monte tout seul quand tu valides les étapes ; tu peux refaire le test dans les réglages.</p></Panel>
  <button class="btn btn-primary" onclick={onDone}>▶ Commencer</button>
{:else}
  <p class="mono muted">◢ Test de placement · {st.asked + 1}/{PLACEMENT_MAX} maximum</p>
  <Panel title="Écoute, puis choisis le sens">
    <button class="btn" onclick={() => playPhrase(q.phrase)}>🔊 Écouter</button>
    {#if showText}<p class="txt" dir={LANG_INFO[lang].rtl ? 'rtl' : 'auto'}>{q.phrase.en}</p>{/if}
    {#if q.phrase.rom && showText}<p class="mono muted">{q.phrase.rom}</p>{/if}
  </Panel>
  {#each q.options as opt, k}
    <button class="btn opt" onclick={() => answer(k)}>{opt}</button>
  {/each}
  <button class="btn" onclick={() => answer(null)}>Je n'ai pas compris</button>
  <button class="btn" onclick={skip}>Passer le test</button>
{/if}

<style>
  .opt { text-transform: none; letter-spacing: 0; font-family: var(--font-ui); font-size: 18px; justify-content: flex-start; text-align: left; }
  .txt { font-size: 20px; margin: 10px 0 0; color: var(--title); }
</style>
