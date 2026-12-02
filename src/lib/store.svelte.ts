import { db } from '../data/db';
import { Repository } from '../data/repository';
import { dashboard, todayIso, type FinanceData } from '../domain';
import { loadDemo } from '../data/demo';
import { DEMO, refuseInDemo } from './demo';
import type { PinHash } from './pin';

export const repo = new Repository(db);

export type Theme = 'auto' | 'light' | 'dark';

const EMPTY: FinanceData = { accounts: [], operations: [], recurrings: [], debts: [], goals: [] };

/** L'état de l'appli : les données (rechargées après chaque écriture) et les préférences. */
class AppState {
  data = $state.raw<FinanceData>(EMPTY);
  loaded = $state(false);
  today = $state(todayIso());
  hidden = $state(false);
  theme = $state<Theme>('auto');
  lastBackupAt = $state<string | null>(null);
  pin = $state.raw<PinHash | null>(null);

  dashboard = $derived(dashboard(this.data, this.today));

  async init(): Promise<void> {
    const [hidden, theme, lastBackupAt, pin] = await Promise.all([
      repo.getSetting('hideAmounts', false),
      repo.getSetting<Theme>('theme', 'auto'),
      repo.getSetting<string | null>('lastBackupAt', null),
      repo.getSetting<PinHash | null>('pin', null),
    ]);
    this.hidden = hidden;
    this.theme = theme;
    this.lastBackupAt = lastBackupAt;
    this.pin = pin;
    // Démo : des données d'exemple sur un appareil vide (des données déjà présentes ne sont jamais effacées)
    if (DEMO && (await repo.loadAll()).accounts.length === 0) await loadDemo(repo, todayIso());
    await this.sync();
  }

  /** Recharge tout depuis IndexedDB. */
  async refresh(): Promise<void> {
    this.data = await repo.loadAll();
    this.loaded = true;
  }

  /** À l'ouverture et au retour au premier plan : nouvelle date, échéances passées créées. */
  async sync(): Promise<number> {
    this.today = todayIso();
    const created = await repo.applyRecurring(this.today);
    await this.refresh();
    return created;
  }

  /** Une écriture, puis rechargement (et création des échéances devenues dues). */
  async mutate<T>(write: () => Promise<T>): Promise<T> {
    if (DEMO) refuseInDemo();
    const result = await write();
    await repo.applyRecurring(this.today);
    await this.refresh();
    return result;
  }

  async toggleHidden(): Promise<void> {
    // Enregistré d'abord : l'état affiché est toujours celui retrouvé au prochain lancement
    const hidden = !this.hidden;
    await repo.setSetting('hideAmounts', hidden);
    this.hidden = hidden;
  }

  async setTheme(theme: Theme): Promise<void> {
    this.theme = theme;
    // Copie synchrone, lue avant le premier affichage (pas de flash de thème)
    try {
      localStorage.setItem('theme', theme);
    } catch {
      /* stockage local indisponible */
    }
    await repo.setSetting('theme', theme);
  }

  async markBackedUp(): Promise<void> {
    this.lastBackupAt = new Date().toISOString();
    await repo.setSetting('lastBackupAt', this.lastBackupAt);
  }

  async setPin(pin: PinHash | null): Promise<void> {
    if (DEMO) refuseInDemo();
    this.pin = pin;
    await repo.setSetting('pin', pin);
  }

  accountName(id: number): string {
    return this.data.accounts.find((a) => a.id === id)?.name ?? 'Compte supprimé';
  }
}

export const app = new AppState();
