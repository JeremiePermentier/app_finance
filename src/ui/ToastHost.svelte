<script lang="ts">
  import { toasts } from '../lib/toast.svelte';
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each toasts.items as toast (toast.id)}
    <div class="toast" class:is-error={toast.tone === 'error'}>
      <span>{toast.message}</span>
      {#if toast.action}
        {@const action = toast.action}
        <button
          type="button"
          class="toast-action"
          onclick={async () => {
            toasts.dismiss(toast.id);
            await action.run();
          }}
        >
          {action.label}
        </button>
      {/if}
    </div>
  {/each}
</div>
