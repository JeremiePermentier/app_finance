import { app } from './store.svelte';

const COLORS = { light: '#f6f4fb', dark: '#121018' };

/** Applique le thème choisi (ou celui du système) et met à jour la couleur de la barre système. */
export function setupTheme(): void {
  const media = matchMedia('(prefers-color-scheme: dark)');
  const apply = (): void => {
    const resolved = app.theme === 'auto' ? (media.matches ? 'dark' : 'light') : app.theme;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.remove();
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = COLORS[resolved];
    document.head.append(meta);
  };
  media.addEventListener('change', apply);
  $effect.root(() => {
    $effect(() => {
      void app.theme;
      apply();
    });
  });
}
