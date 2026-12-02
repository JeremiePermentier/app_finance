import { svelte } from '@sveltejs/vite-plugin-svelte';
import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

// HTTPS local (certificats mkcert générés par `npm run certs`) : indispensable depuis le téléphone,
// le service worker et l'installation exigent un contexte sécurisé.
const https =
  !process.env.E2E && existsSync('certs/cert.pem') && existsSync('certs/key.pem')
    ? { cert: readFileSync('certs/cert.pem'), key: readFileSync('certs/key.pem') }
    : undefined;

// Chemin de publication : « / » en local, « /<dépôt>/ » sur GitHub Pages (fixé par le workflow de déploiement)
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { https, port: 5173 },
  preview: { https, port: 4173 },
  build: { target: 'es2022', sourcemap: false },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        id: './',
        name: 'Finances',
        short_name: 'Finances',
        description:
          'Finances personnelles, 100 % sur ton appareil : comptes, automatisations, dettes et objectifs d’épargne.',
        lang: 'fr',
        dir: 'ltr',
        start_url: './#/',
        scope: './',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        orientation: 'any',
        theme_color: '#4b2bbf',
        background_color: '#f6f4fb',
        categories: ['finance', 'productivity'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          {
            name: 'Nouvelle opération',
            short_name: 'Opération',
            url: './#/?action=nouvelle-operation',
            icons: [{ src: 'icons/shortcut-new.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'Accueil',
            url: './#/',
            icons: [{ src: 'icons/shortcut-home.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        // Tout le build est précaché : l'appli démarre en mode avion
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
      devOptions: { enabled: false },
    }),
  ],
});
