import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  compilerOptions: {
    // Les formulaires recopient volontairement leurs props initiales dans un état local modifiable :
    // chaque feuille est montée à neuf, la valeur initiale est la bonne.
    warningFilter: (warning) => warning.code !== 'state_referenced_locally',
  },
};
