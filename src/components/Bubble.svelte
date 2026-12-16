<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Role } from '../content/types'

  let { role, avatar, children }: { role: Role; avatar: string; children: Snippet } = $props()
</script>

<div class="line {role}">
  {#if role === 'other'}<span class="avatar" aria-hidden="true">{avatar}</span>{/if}
  <div class="bubble">{@render children()}</div>
</div>

<style>
  .line { display: flex; gap: 8px; align-items: flex-start; }
  .me { justify-content: flex-end; }
  .avatar { flex: none; width: 40px; height: 40px; display: grid; place-items: center; font-size: 22px; border: 1px solid var(--c2); border-radius: 50%; }
  .bubble { min-width: 0; max-width: 85%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 14px; background: var(--msg-bg); overflow-wrap: anywhere; }
  .me .bubble { border-color: var(--c); background: var(--btn-strong); }
</style>
