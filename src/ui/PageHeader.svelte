<script lang="ts">
  import type { Snippet } from 'svelte';
  import { router } from '../lib/router.svelte';
  import { app } from '../lib/store.svelte';
  import Icon from './Icon.svelte';

  let { title, back, actions }: { title: string; back?: string; actions?: Snippet } = $props();
</script>

<header class="page-header">
  {#if back}
    <button type="button" class="icon-btn page-back" onclick={() => router.back(back)} aria-label="Retour">
      <Icon name="back" />
    </button>
  {/if}
  <h1>{title}</h1>
  <div class="page-actions">
    {@render actions?.()}
    <button
      type="button"
      class="icon-btn"
      onclick={() => app.toggleHidden()}
      aria-pressed={app.hidden}
      aria-label={app.hidden ? 'Afficher les montants' : 'Masquer les montants'}
      title={app.hidden ? 'Afficher les montants' : 'Masquer les montants'}
    >
      <Icon name={app.hidden ? 'eyeOff' : 'eye'} />
    </button>
  </div>
</header>
