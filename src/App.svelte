<script lang="ts">
  import OperationForm from './forms/OperationForm.svelte';
  import { media } from './lib/media.svelte';
  import { pwa } from './lib/pwa.svelte';
  import { href, router } from './lib/router.svelte';
  import { sheets } from './lib/sheet.svelte';
  import { app } from './lib/store.svelte';
  import DebtDetail from './screens/DebtDetail.svelte';
  import GoalDetail from './screens/GoalDetail.svelte';
  import Home from './screens/Home.svelte';
  import Operations from './screens/Operations.svelte';
  import Plans from './screens/Plans.svelte';
  import Recurring from './screens/Recurring.svelte';
  import Settings from './screens/Settings.svelte';
  import Icon, { type IconName } from './ui/Icon.svelte';
  import Lock from './ui/Lock.svelte';
  import SheetHost from './ui/SheetHost.svelte';
  import ToastHost from './ui/ToastHost.svelte';

  let { locked: initiallyLocked }: { locked: boolean } = $props();
  let locked = $state(initiallyLocked);

  const route = $derived(router.route);
  const TABS: Array<{ id: typeof route.tab; path: string; label: string; short: string; icon: IconName }> = [
    { id: 'home', path: '/', label: 'Accueil', short: 'Accueil', icon: 'home' },
    { id: 'operations', path: '/operations', label: 'Opérations', short: 'Opérations', icon: 'list' },
    { id: 'plans', path: '/objectifs', label: 'Objectifs & dettes', short: 'Objectifs', icon: 'target' },
    { id: 'settings', path: '/reglages', label: 'Réglages', short: 'Réglages', icon: 'settings' },
  ];

  const newOperation = (): void => sheets.open('Nouvelle opération', OperationForm, {});

  // Raccourcis déclenchés au relâchement : la lettre tapée ne doit pas atterrir dans le champ qui prend le focus
  let pendingShortcut: string | null = null;

  function shortcutAllowed(event: KeyboardEvent): boolean {
    if (locked || sheets.stack.length > 0 || event.metaKey || event.ctrlKey || event.altKey) return false;
    return !(event.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
  }

  function onKeydown(event: KeyboardEvent): void {
    if ((event.key === 'n' || event.key === '/') && shortcutAllowed(event)) {
      event.preventDefault();
      pendingShortcut = event.key;
    }
  }

  function onKeyup(event: KeyboardEvent): void {
    if (event.key !== pendingShortcut) return;
    pendingShortcut = null;
    if (event.key === 'n') newOperation();
    else if (route.name === 'operations') dispatchEvent(new Event('app:focus-search'));
    else router.navigate('/operations?recherche');
  }

  // Pas de menu contextuel « page web » sur les éléments d'interface
  function onContextMenu(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('nav, button, a, .op, .sheet-handle')) event.preventDefault();
  }

  // Raccourcis du manifeste (« Nouvelle opération ») : #/?action=nouvelle-operation
  $effect(() => {
    if (!locked && route.query.get('action') === 'nouvelle-operation') {
      router.navigate('/', { replace: true });
      newOperation();
    }
  });
</script>

<svelte:window onkeydown={onKeydown} onkeyup={onKeyup} oncontextmenu={onContextMenu} />

{#if locked}
  <Lock onunlock={() => (locked = false)} />
{:else}
  <div class="app" class:is-desktop={media.desktop}>
    <a class="skip-link" href="#main">Aller au contenu</a>

    <nav class={media.desktop ? 'rail' : 'tabbar'} aria-label="Navigation principale">
      {#if media.desktop}
        <div class="rail-brand"><Icon name="wallet" size={26} /> <span>Finances</span></div>
        <button type="button" class="btn btn-primary rail-new" onclick={newOperation}>
          <Icon name="plus" size={20} /> Nouvelle opération
        </button>
      {/if}
      {#each TABS as tab, index (tab.id)}
        {#if !media.desktop && index === 2}
          <button type="button" class="tab-fab" onclick={newOperation} aria-label="Nouvelle opération">
            <Icon name="plus" size={28} />
          </button>
        {/if}
        <a class="tab" href={href(tab.path)} aria-current={route.tab === tab.id ? 'page' : undefined}>
          <Icon name={tab.icon} />
          <span>{media.desktop ? tab.label : tab.short}</span>
        </a>
        {#if media.desktop && tab.id === 'operations'}
          <a
            class="tab tab--sub"
            href={href('/automatisations')}
            aria-current={route.name === 'recurring' ? 'page' : undefined}
          >
            <Icon name="repeat" size={20} /><span>Automatisations</span>
          </a>
        {/if}
      {/each}
    </nav>

    <main id="main" class="view" tabindex="-1">
      {#if pwa.updateAvailable}
        <div class="update-banner" role="status">
          <span>Nouvelle version disponible</span>
          <button type="button" class="btn btn-small btn-primary" onclick={() => pwa.applyUpdate()}>
            Mettre à jour
          </button>
        </div>
      {/if}
      <div class="view-inner">
        {#key `${route.name}:${route.params.id ?? ''}`}
          {#if route.name === 'home'}<Home />
          {:else if route.name === 'operations'}<Operations />
          {:else if route.name === 'recurring'}<Recurring />
          {:else if route.name === 'plans'}<Plans />
          {:else if route.name === 'debt'}<DebtDetail id={Number(route.params.id)} />
          {:else if route.name === 'goal'}<GoalDetail id={Number(route.params.id)} />
          {:else if route.name === 'settings'}<Settings />
          {:else}<Home />{/if}
        {/key}
      </div>
    </main>

    <SheetHost />
    <ToastHost />
  </div>
{/if}

<!-- Lecture d'écran : l'appli annonce les changements d'écran -->
<p class="visually-hidden" aria-live="polite">{app.loaded ? '' : 'Chargement…'}</p>
