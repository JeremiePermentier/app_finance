import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Installation, mises à jour du service worker et persistance du stockage. */
class Pwa {
  updateAvailable = $state(false);
  offlineReady = $state(false);
  installEvent = $state.raw<BeforeInstallPromptEvent | null>(null);
  standalone = $state(false);
  persisted = $state<boolean | null>(null);
  usage = $state<{ usage: number; quota: number } | null>(null);
  readonly isIos =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  private updateSW: ((reload?: boolean) => Promise<void>) | null = null;

  /** Bouton « Installer » : Chrome/Edge/Android (invite native) ou iOS (aide). */
  get canInstall(): boolean {
    return !this.standalone && (this.installEvent !== null || this.isIos);
  }

  init(): void {
    const media = matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
    const update = (): void => {
      this.standalone =
        media.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    };
    update();
    media.addEventListener('change', update);

    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installEvent = event as BeforeInstallPromptEvent;
    });
    addEventListener('appinstalled', () => (this.installEvent = null));

    if ('serviceWorker' in navigator) {
      this.updateSW = registerSW({
        immediate: true,
        onNeedRefresh: () => (this.updateAvailable = true),
        onOfflineReady: () => (this.offlineReady = true),
        onRegisteredSW: (_url, registration) => {
          // Vérifie de temps en temps s'il y a une nouvelle version (quand le PC sert l'appli)
          if (registration) setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
        },
      });
    }
    void this.refreshStorage();
  }

  async install(): Promise<boolean> {
    if (!this.installEvent) return false;
    await this.installEvent.prompt();
    const { outcome } = await this.installEvent.userChoice;
    this.installEvent = null;
    return outcome === 'accepted';
  }

  async applyUpdate(): Promise<void> {
    await this.updateSW?.(true);
  }

  /** Demande au navigateur de ne pas effacer les données (une fois, au premier lancement). */
  async requestPersistence(): Promise<boolean> {
    if (!navigator.storage?.persist) return false;
    const granted = await navigator.storage.persist();
    await this.refreshStorage();
    return granted;
  }

  async refreshStorage(): Promise<void> {
    if (!navigator.storage) return;
    this.persisted = navigator.storage.persisted ? await navigator.storage.persisted() : null;
    if (navigator.storage.estimate) {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      this.usage = { usage, quota };
    }
  }
}

export const pwa = new Pwa();
