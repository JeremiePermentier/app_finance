/// <reference types="svelte" />
/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** « 1 » : version de démonstration en lecture seule (site public) */
  readonly VITE_DEMO?: string;
}
