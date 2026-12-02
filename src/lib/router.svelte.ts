import { withViewTransition } from './viewTransition';

export type RouteName =
  'home' | 'operations' | 'recurring' | 'plans' | 'debt' | 'goal' | 'settings' | 'notFound';

export interface Route {
  name: RouteName;
  params: Record<string, string>;
  query: URLSearchParams;
  /** Onglet de navigation à mettre en avant */
  tab: 'home' | 'operations' | 'plans' | 'settings';
}

const PATTERNS: Array<[RegExp, RouteName, Route['tab']]> = [
  [/^\/?$/, 'home', 'home'],
  [/^\/operations$/, 'operations', 'operations'],
  [/^\/automatisations$/, 'recurring', 'operations'],
  [/^\/objectifs$/, 'plans', 'plans'],
  [/^\/dettes\/(?<id>\d+)$/, 'debt', 'plans'],
  [/^\/objectifs\/(?<id>\d+)$/, 'goal', 'plans'],
  [/^\/reglages$/, 'settings', 'settings'],
];

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path = '/', search = ''] = raw.split('?');
  for (const [pattern, name, tab] of PATTERNS) {
    const match = pattern.exec(path);
    if (match) return { name, params: { ...match.groups }, query: new URLSearchParams(search), tab };
  }
  return { name: 'notFound', params: {}, query: new URLSearchParams(search), tab: 'home' };
}

const DEPTH: Record<RouteName, number> = {
  home: 0,
  operations: 0,
  plans: 0,
  settings: 0,
  notFound: 0,
  recurring: 1,
  debt: 1,
  goal: 1,
};

/** Routage par hash : marche hors ligne, sans configuration serveur. */
class Router {
  route = $state<Route>(parseHash(location.hash));
  /** Au moins un changement d'écran depuis l'ouverture : « retour » peut remonter l'historique. */
  private moved = false;

  constructor() {
    addEventListener('hashchange', () => {
      this.moved = true;
      const next = parseHash(location.hash);
      const direction =
        DEPTH[next.name] > DEPTH[this.route.name]
          ? 'forward'
          : DEPTH[next.name] < DEPTH[this.route.name]
            ? 'back'
            : 'none';
      const changed = next.name !== this.route.name || next.params.id !== this.route.params.id;
      withViewTransition(() => (this.route = next), changed ? direction : 'none');
    });
  }

  navigate(path: string, { replace = false } = {}): void {
    const hash = '#' + path;
    if (location.hash === hash) return;
    if (replace) {
      history.replaceState(history.state, '', hash);
      this.route = parseHash(hash);
    } else {
      location.hash = hash;
    }
  }

  /** Retour : l'historique s'il existe, sinon l'écran parent. */
  back(fallback: string): void {
    if (this.moved) history.back();
    else this.navigate(fallback);
  }
}

export const router = new Router();
export const href = (path: string): string => '#' + path;
