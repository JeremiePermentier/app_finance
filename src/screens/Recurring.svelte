<script lang="ts">
  import {
    CATEGORY_EMOJIS,
    FREQUENCY_LABELS,
    monthlyAmountCents,
    nextEffectiveDate,
    sortRecurrings,
    type RecurringOperation,
  } from '../domain';
  import RecurringForm from '../forms/RecurringForm.svelte';
  import { formatDate } from '../lib/format';
  import { sheets } from '../lib/sheet.svelte';
  import { app } from '../lib/store.svelte';
  import Amount from '../ui/Amount.svelte';
  import Empty from '../ui/Empty.svelte';
  import Icon from '../ui/Icon.svelte';
  import PageHeader from '../ui/PageHeader.svelte';

  const rows = $derived(sortRecurrings(app.data.recurrings));
  const edit = (recurring: RecurringOperation): void =>
    sheets.open('Modifier l’automatisation', RecurringForm, { recurring });
  const link = (r: RecurringOperation): string | null =>
    r.debtId !== null
      ? `Dette : ${app.data.debts.find((d) => d.id === r.debtId)?.name ?? '?'}`
      : r.goalId !== null
        ? `Objectif : ${app.data.goals.find((g) => g.id === r.goalId)?.name ?? '?'}`
        : null;
</script>

<PageHeader title="Automatisations" back="/operations">
  {#snippet actions()}
    <button
      type="button"
      class="icon-btn"
      onclick={() => sheets.open('Nouvelle automatisation', RecurringForm)}
      aria-label="Nouvelle automatisation"
    >
      <Icon name="plus" />
    </button>
  {/snippet}
</PageHeader>

<p class="intro">
  Salaire, loyer, abonnements : chaque échéance passée devient une opération, toute seule, à chaque ouverture
  de l'appli. Après une absence, les échéances manquées sont rattrapées.
</p>

{#if rows.length === 0}
  <Empty title="Aucune automatisation">
    <button
      type="button"
      class="btn btn-primary"
      onclick={() => sheets.open('Nouvelle automatisation', RecurringForm)}
    >
      Automatiser une opération
    </button>
  </Empty>
{:else}
  <ul class="list-card">
    {#each rows as r (r.id)}
      <li>
        <button type="button" class="list-item" class:is-inactive={!r.active} onclick={() => edit(r)}>
          <span class="op-icon" aria-hidden="true">{CATEGORY_EMOJIS[r.category]}</span>
          <span class="op-main">
            <span class="op-label">{r.label}</span>
            <span class="op-meta">
              {FREQUENCY_LABELS[r.frequency]} ·
              {#if r.active}prochaine le {formatDate(nextEffectiveDate(r), {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}{:else}arrêtée{/if}
              {#if link(r)}<br />{link(r)}{/if}
            </span>
          </span>
          <span class="list-amount">
            <Amount cents={r.amountCents} signed tone />
            {#if r.frequency !== 'monthly'}<small>
                ≈ <Amount cents={monthlyAmountCents(r)} signed round />/mois
              </small>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>
{/if}
