import { mount } from 'svelte';
import App from './App.svelte';
import './styles/app.css';
import { pwa } from './lib/pwa.svelte';
import { app } from './lib/store.svelte';
import { ReadOnlyError } from './lib/demo';
import { fillScreenOnIphone } from './lib/screenGap';
import { setupTheme } from './lib/theme.svelte';
import { repo } from './lib/store.svelte';
import { toasts } from './lib/toast.svelte';

// Version de démo : une écriture refusée est déjà expliquée par un toast
addEventListener('unhandledrejection', (event) => {
  if (event.reason instanceof ReadOnlyError) event.preventDefault();
});

async function start(): Promise<void> {
  pwa.init();
  await app.init();
  fillScreenOnIphone();
  setupTheme();

  // Premier lancement : on demande au navigateur de ne pas effacer les données
  if (!(await repo.getSetting('persistAsked', false))) {
    await repo.setSetting('persistAsked', true);
    void pwa.requestPersistence();
  }

  mount(App, { target: document.getElementById('app')!, props: { locked: app.pin !== null } });
  document.getElementById('splash')?.remove();

  // Pas de tâche de nuit : les échéances passées sont créées au retour au premier plan
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    const created = await app.sync();
    if (created > 0)
      toasts.show(
        `${created} opération${created > 1 ? 's' : ''} automatique${created > 1 ? 's' : ''} ajoutée${created > 1 ? 's' : ''}.`,
      );
    void pwa.refreshStorage();
  });
}

void start();
