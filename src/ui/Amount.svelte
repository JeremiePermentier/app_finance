<script lang="ts">
  import { money } from '../lib/format';
  import { app } from '../lib/store.svelte';

  let {
    cents,
    signed = false,
    round = false,
    tone = false,
    class: className = '',
  }: { cents: number; signed?: boolean; round?: boolean; tone?: boolean; class?: string } = $props();

  const text = $derived(money(cents, { signed, round }));
</script>

<!-- Œil fermé : le montant est masqué, mais reste lisible par un lecteur d'écran qui l'annonce comme masqué -->
<span
  class="amount {className}"
  class:is-in={tone && cents > 0}
  class:is-out={tone && cents < 0}
  class:is-hidden={app.hidden}
  aria-label={app.hidden ? 'Montant masqué' : undefined}
>
  {#if app.hidden}••••&nbsp;€{:else}{text}{/if}
</span>
