<script lang="ts">
  import {
    CATEGORY_EMOJIS,
    CATEGORY_LABELS,
    OPERATION_CATEGORIES,
    firstOfMonth,
    firstOfMonthPlus,
    lastOfMonth,
    normalizeLabel,
    sortAccountsByName,
    sortOperationsDesc,
    type Operation,
  } from '../domain';
  import { MonthYear, weekdayDayMonth } from '../lib/format';
  import { href, router } from '../lib/router.svelte';
  import { app } from '../lib/store.svelte';
  import Amount from '../ui/Amount.svelte';
  import Empty from '../ui/Empty.svelte';
  import Icon from '../ui/Icon.svelte';
  import OperationRow from '../ui/OperationRow.svelte';
  import PageHeader from '../ui/PageHeader.svelte';
  import Skeleton from '../ui/Skeleton.svelte';

  const query = router.route.query;
  let month = $state(query.get('mois') ? `${query.get('mois')}-01` : firstOfMonth(app.today));
  let account = $state(query.get('compte') ?? '');
  let category = $state(query.get('categorie') ?? '');
  let search = $state(query.get('q') ?? '');
  let searchInput = $state<HTMLInputElement>();

  const accounts = $derived(sortAccountsByName(app.data.accounts));
  const term = $derived(normalizeLabel(search));

  const filtered = $derived.by(() => {
    const from = month;
    const to = lastOfMonth(month);
    return sortOperationsDesc(
      app.data.operations.filter(
        (o) =>
          // Une recherche porte sur tous les mois
          (term !== '' || (o.date >= from && o.date <= to)) &&
          (account === '' || o.accountId === Number(account)) &&
          (category === '' || o.category === category) &&
          (term === '' || normalizeLabel(o.label).includes(term)),
      ),
    );
  });

  const groups = $derived.by(() => {
    const byDay = new Map<string, Operation[]>();
    for (const op of filtered) byDay.set(op.date, [...(byDay.get(op.date) ?? []), op]);
    return [...byDay].map(([date, operations]) => ({
      date,
      operations,
      total: operations.reduce((s, o) => s + o.amountCents, 0),
    }));
  });
  const totals = $derived(
    filtered.reduce(
      (acc, o) =>
        o.amountCents > 0
          ? { ...acc, income: acc.income + o.amountCents }
          : { ...acc, expenses: acc.expenses - o.amountCents },
      { income: 0, expenses: 0 },
    ),
  );

  // Le filtre se retrouve dans l'adresse (partage d'écran, retour arrière)
  $effect(() => {
    const params = new URLSearchParams();
    if (month !== firstOfMonth(app.today)) params.set('mois', month.slice(0, 7));
    if (account) params.set('compte', account);
    if (category) params.set('categorie', category);
    if (search) params.set('q', search);
    const qs = params.toString();
    router.navigate('/operations' + (qs ? `?${qs}` : ''), { replace: true });
  });

  $effect(() => {
    const onFocus = (): void => searchInput?.focus();
    addEventListener('app:focus-search', onFocus);
    if (query.get('recherche') !== null) searchInput?.focus();
    return () => removeEventListener('app:focus-search', onFocus);
  });
</script>

<PageHeader title="Opérations">
  {#snippet actions()}
    <a class="icon-btn" href={href('/automatisations')} aria-label="Automatisations" title="Automatisations">
      <Icon name="repeat" />
    </a>
  {/snippet}
</PageHeader>

<div class="filters" role="search">
  <label class="search">
    <Icon name="search" size={18} />
    <span class="visually-hidden">Rechercher</span>
    <input
      bind:this={searchInput}
      type="search"
      placeholder="Rechercher un libellé"
      bind:value={search}
      enterkeyhint="search"
    />
  </label>
  <div class="month-stepper" class:is-disabled={term !== ''}>
    <button
      type="button"
      class="icon-btn"
      onclick={() => (month = firstOfMonthPlus(month, -1))}
      aria-label="Mois précédent"
      disabled={term !== ''}
    >
      <Icon name="back" />
    </button>
    <span aria-live="polite">{term !== '' ? 'Tous les mois' : MonthYear(month)}</span>
    <button
      type="button"
      class="icon-btn"
      onclick={() => (month = firstOfMonthPlus(month, 1))}
      aria-label="Mois suivant"
      disabled={term !== ''}
    >
      <Icon name="chevron" />
    </button>
  </div>
  <div class="filter-selects">
    <select class="input input--compact" bind:value={account} aria-label="Compte">
      <option value="">Tous les comptes</option>
      {#each accounts as a (a.id)}<option value={String(a.id)}>{a.name}</option>{/each}
    </select>
    <select class="input input--compact" bind:value={category} aria-label="Catégorie">
      <option value="">Toutes les catégories</option>
      {#each OPERATION_CATEGORIES as c (c)}<option value={c}>
          {CATEGORY_EMOJIS[c]}
          {CATEGORY_LABELS[c]}
        </option>{/each}
    </select>
  </div>
</div>

{#if !app.loaded}
  <Skeleton lines={6} />
{:else if filtered.length === 0}
  <Empty title={term ? 'Aucun résultat' : 'Aucune opération'}>
    {term
      ? 'Essaie un autre mot.'
      : 'Rien pour ce mois avec ces filtres. Ajoute une opération avec le bouton « + ».'}
  </Empty>
{:else}
  <div class="op-summary">
    <span>Entrées <strong><Amount cents={totals.income} class="is-in" /></strong></span>
    <span>Sorties <strong><Amount cents={totals.expenses} class="is-out" /></strong></span>
  </div>
  <p class="help swipe-hint">
    Glisse une opération vers la gauche pour la supprimer, vers la droite pour la modifier.
  </p>
  {#each groups as group (group.date)}
    <section class="day" aria-label={weekdayDayMonth(group.date)}>
      <h2 class="day-title">
        <span>{weekdayDayMonth(group.date)}</span>
        <Amount cents={group.total} signed />
      </h2>
      <ul class="ops">
        {#each group.operations as operation (operation.id)}<OperationRow
            {operation}
            showAccount={account === ''}
          />{/each}
      </ul>
    </section>
  {/each}
{/if}
