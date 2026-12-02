import type { Operation } from '../domain';
import { haptic } from './haptics';
import { app, repo } from './store.svelte';
import { toasts } from './toast.svelte';

/** Suppression immédiate, avec « Annuler » dans le toast (comme dans les applis mobiles). */
export async function deleteOperationWithUndo(operation: Operation): Promise<void> {
  await app.mutate(() => repo.deleteOperation(operation.id));
  haptic([10, 40, 10]);
  toasts.show(`« ${operation.label} » supprimée.`, {
    action: {
      label: 'Annuler',
      run: async () => {
        await app.mutate(() => repo.restoreOperation(operation));
        toasts.show('Opération restaurée.');
      },
    },
  });
}
