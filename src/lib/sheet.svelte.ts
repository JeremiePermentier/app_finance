import type { Component } from 'svelte';
import { DEMO, explainReadOnly } from './demo';

export interface SheetEntry {
  id: number;
  title: string;
  component: Component<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  props: Record<string, unknown>;
}

let nextId = 1;

/**
 * Pile de feuilles (bottom sheets sur mobile, fenêtres centrées sur PC).
 * Chaque feuille ajoute une entrée d'historique : le bouton/geste « retour » la ferme,
 * comme dans une appli native.
 */
class Sheets {
  // « raw » : les props (des entités) restent des objets simples, enregistrables tels quels dans IndexedDB
  stack = $state.raw<SheetEntry[]>([]);
  private waiters: Array<() => void> = [];

  constructor() {
    // Rechargé avec une feuille ouverte : l'entrée d'historique ne correspond plus à rien
    if (typeof history.state?.sheet === 'number') history.replaceState({ ...history.state, sheet: 0 }, '');
    addEventListener('popstate', () => {
      const depth = typeof history.state?.sheet === 'number' ? history.state.sheet : 0;
      if (this.stack.length > depth) this.stack = this.stack.slice(0, depth);
      if (this.stack.length === depth) this.waiters.splice(0).forEach((resolve) => resolve());
    });
  }

  /** `readOnly` : la feuille ne modifie rien (seules celles-là s'ouvrent dans la version de démo). */
  open<P extends Record<string, unknown>>(
    title: string,
    component: Component<P>,
    props: P = {} as P,
    options: { readOnly?: boolean } = {},
  ): void {
    if (DEMO && !options.readOnly) return explainReadOnly();
    this.stack = [...this.stack, { id: nextId++, title, component, props }];
    history.pushState({ ...history.state, sheet: this.stack.length }, '');
  }

  /** Ferme la feuille du dessus (en revenant dans l'historique). */
  close(): Promise<void> {
    if (this.stack.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      this.waiters.push(resolve);
      history.back();
    });
  }

  async closeAll(): Promise<void> {
    while (this.stack.length > 0) await this.close();
  }
}

export const sheets = new Sheets();
