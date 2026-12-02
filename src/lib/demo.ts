import { toasts } from './toast.svelte';

/**
 * Version de démonstration (site public sur GitHub Pages, build avec VITE_DEMO=1) :
 * des données d'exemple à consulter, sans possibilité d'en ajouter, modifier ou supprimer.
 */
export const DEMO = import.meta.env.VITE_DEMO === '1';

export class ReadOnlyError extends Error {
  constructor() {
    super('Version de démonstration en lecture seule');
    this.name = 'ReadOnlyError';
  }
}

export function explainReadOnly(): void {
  toasts.show('Version de démonstration : ajout et modification désactivés.');
}

/** Pour une écriture : explique, puis interrompt l'action en cours. */
export function refuseInDemo(): never {
  explainReadOnly();
  throw new ReadOnlyError();
}
