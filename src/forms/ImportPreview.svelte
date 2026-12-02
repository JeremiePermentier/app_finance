<script lang="ts">
  import type { Backup, BackupPreview } from '../data/backup';
  import { formatDate, formatTimestamp } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';

  let { backup, preview }: { backup: Backup; preview: BackupPreview } = $props();
  let confirmed = $state(false);

  async function restore(): Promise<void> {
    await app.mutate(() => repo.replaceAll(backup.data));
    haptic();
    await sheets.close();
    toasts.show('Sauvegarde restaurée.');
  }
</script>

<div class="form">
  <p>
    Sauvegarde du <strong>
      {preview.exportedAt ? formatTimestamp(preview.exportedAt) : 'date inconnue'}
    </strong>
    (version {preview.appVersion}) :
  </p>
  <ul class="preview-counts">
    <li><strong>{preview.counts.accounts}</strong> compte(s)</li>
    <li>
      <strong>{preview.counts.operations}</strong> opération(s){#if preview.firstDate && preview.lastDate}, du {formatDate(
          preview.firstDate,
        )} au {formatDate(preview.lastDate)}{/if}
    </li>
    <li><strong>{preview.counts.recurrings}</strong> automatisation(s)</li>
    <li><strong>{preview.counts.debts}</strong> dette(s)</li>
    <li><strong>{preview.counts.goals}</strong> objectif(s)</li>
  </ul>
  <p class="alert">
    Toutes les données actuelles de cet appareil ({app.data.operations.length} opérations) seront remplacées.
  </p>
  <label class="switch">
    <input type="checkbox" bind:checked={confirmed} />
    <span>J'ai compris, remplacer mes données</span>
  </label>
  <div class="form-actions">
    <button type="button" class="btn btn-ghost" onclick={() => sheets.close()}>Annuler</button>
    <button type="button" class="btn btn-danger" disabled={!confirmed} onclick={restore}>Restaurer</button>
  </div>
</div>
