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
    border-radius: var(--radius);
    clip-path: polygon(var(--bevel) 0, 100% 0, 100% calc(100% - var(--bevel)), calc(100% - var(--bevel)) 100%, 0 100%, 0 var(--bevel));
  }
  .panel::before {
    content: '';
    position: absolute;
    inset: 1px;
    z-index: -1;
    border-radius: var(--radius);
    background: linear-gradient(135deg, var(--panel-a), var(--panel-b));
    box-shadow: inset 0 0 24px color-mix(in srgb, var(--c) calc(var(--glow) * 0.8), transparent);
    clip-path: polygon(calc(var(--bevel) - 0.6px) 0, 100% 0, 100% calc(100% - var(--bevel) + 0.6px), calc(100% - var(--bevel) + 0.6px) 100%, 0 100%, 0 calc(var(--bevel) - 0.6px));
  }
</style>
