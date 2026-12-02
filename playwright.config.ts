import { defineConfig, devices } from '@playwright/test';

// Les parcours tournent sur le build de production (service worker compris), servi en local.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4174',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx vite build && npx vite preview --port 4174 --strictPort --bypass-lock',
      url: 'http://localhost:4174',
      reuseExistingServer: false,
      timeout: 120_000,
      // Le certificat local éventuel n'est pas utilisé pour les tests
      env: { E2E: '1' },
    },
    {
      // La version de démonstration publiée sur GitHub Pages, construite à part
      command:
        'npx vite build --outDir dist-demo && npx vite preview --outDir dist-demo --port 4175 --strictPort --bypass-lock',
      url: 'http://localhost:4175',
      reuseExistingServer: false,
      timeout: 120_000,
      env: { E2E: '1', VITE_DEMO: '1' },
    },
  ],
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, browserName: 'chromium' },
    },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
});
