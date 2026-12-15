<script lang="ts">
  import type { Snippet } from 'svelte'
  let { title, children }: { title?: string; children: Snippet } = $props()
</script>

<section class="panel">
  {#if title}<h2 class="label">{title}</h2>{/if}
  {@render children()}
</section>

<style>
  .panel {
    position: relative;
    isolation: isolate;
    padding: 14px;
    background: var(--line);
    clip-path: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px);
  }
  .panel::before {
    content: '';
    position: absolute;
    inset: 1px;
    z-index: -1;
    background: linear-gradient(135deg, #0b2a3aee, #04111aee);
    box-shadow: inset 0 0 24px #4fd8ff22;
    clip-path: polygon(13.4px 0, 100% 0, 100% calc(100% - 13.4px), calc(100% - 13.4px) 100%, 0 100%, 0 13.4px);
  }
</style>
