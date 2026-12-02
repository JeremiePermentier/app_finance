<script lang="ts">
  let { lines = 3, height = 18 }: { lines?: number; height?: number } = $props();
</script>

<div class="skeleton" aria-hidden="true">
  {#each Array(lines) as _, i (i)}
    <span class="skeleton-line" style="height: {height}px; width: {90 - i * 15}%"></span>
  {/each}
</div>
