<script lang="ts">
  import { MonthlyBudget, sortOperationsDesc } from '../domain';
  import { debtRows } from '../domain/overview';
  import DebtForm from '../forms/DebtForm.svelte';
  import TransferForm from '../forms/TransferForm.svelte';
  import { monthYear, percent, shortMonthYear } from '../lib/format';
  import { sheets } from '../lib/sheet.svelte';
  import { app } from '../lib/store.svelte';
  import Amount from '../ui/Amount.svelte';
  import Empty from '../ui/Empty.svelte';
  import Icon from '../ui/Icon.svelte';
  import OperationRow from '../ui/OperationRow.svelte';
  import PageHeader from '../ui/PageHeader.svelte';
  import Simulator from '../ui/Simulator.svelte';

  let { id }: { id: number } = $props();

  const row = $derived(debtRows(app.data, app.today, true).find((r) => r.id === id));
  const operations = $derived(sortOperationsDesc(app.data.operations.filter((o) => o.debtId === id)));
  const capacity = $derived(MonthlyBudget.fromRecurring(app.data.recurrings).capacityCents);
  const sliderMax = $derived(
    row
      ? Math.ceil(Math.max(capacity, Math.floor(row.remainingCents / 3), row.monthly * 2, 10000) / 1000) *
          1000
      : 10000,
  );
  // Au pas du curseur (10 €), arrondi au-dessus : il ne doit pas annoncer plus de mois que le plan
  const start = $derived(row ? Math.ceil((row.monthly || 10000) / 1000) * 1000 : 10000);

  function repay(monthly: boolean): void {
    if (!row) return;
    sheets.open(monthly ? 'Automatiser le remboursement' : 'Rembourser', TransferForm, {
      target: { kind: 'debt', debt: row.debt },
      suggestedCents: Math.min(row.monthly || row.remainingCents, row.remainingCents),
      monthly,
    });
  }
</script>

{#if !row}
  <PageHeader title="Dette" back="/objectifs?vue=dettes" />
  <Empty title="Dette introuvable">Elle a peut-être été supprimée.</Empty>
{:else}
  <PageHeader title={row.name} back="/objectifs?vue=dettes">
    {#snippet actions()}
      <button
        type="button"
        class="icon-btn"
        onclick={() => sheets.open('Modifier la dette', DebtForm, { debt: row.debt })}
        aria-label="Modifier la dette"
      >
        <Icon name="pencil" />
      </button>
    {/snippet}
  </PageHeader>

  {#if row.debt.creditor || row.annualRate > 0}
    <p class="subtitle">
      {row.debt.creditor ? `Auprès de ${row.debt.creditor}` : ''}{row.debt.creditor && row.annualRate > 0
        ? ' · '
        : ''}{row.annualRate > 0 ? `taux annuel ${percent(row.annualRate)}` : ''}
    </p>
  {/if}

  <div class="stack">
    <div class="grid-2">
      <section class="card hero hero--debt" aria-labelledby="debt-remaining">
        <p class="kicker" id="debt-remaining">Reste à rembourser</p>
        <p class="hero-value" data-testid="debt-remaining"><Amount cents={row.remainingCents} /></p>
        <p class="hero-meta">
          <Amount cents={row.repaidCents} /> déjà remboursés sur <Amount cents={row.debt.amountCents} />
        </p>
        <progress class="progress" value={row.progressPercent} max="100" aria-label="Remboursé">
          {row.progressPercent} %
        </progress>
        {#if row.isRepaid}
          <p class="hero-meta">🎉 Dette entièrement remboursée.</p>
        {:else if row.plan}
          <p class="hero-meta">
            Au rythme {row.automated ? 'automatique' : 'prévu'} de <Amount cents={row.monthly} round />/mois :
            fini en
            <strong>{monthYear(row.plan.endDate)}</strong> ({row.plan.months} mois{#if row.plan.interestCents > 0},
              <Amount cents={row.plan.interestCents} round /> d'intérêts{/if}).
          </p>
        {/if}
        {#if !row.isRepaid}
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" onclick={() => repay(false)}>Rembourser</button>
            <button type="button" class="btn btn-secondary" onclick={() => repay(true)}>
              <Icon name="repeat" size={18} />
              {row.automated ? 'Modifier l’automatisation' : 'Automatiser'}
            </button>
          </div>
        {/if}
      </section>

      {#if !row.isRepaid}
        {#key row.remainingCents}
          <Simulator
            title="En combien de temps ?"
            label="Je rembourse chaque mois"
            dateLabel="Dernier versement"
            remainingCents={row.remainingCents}
            rate={row.annualRate}
            {start}
            min={1000}
            max={sliderMax}
            step={1000}
            capacityCents={capacity}
          />
        {/key}
      {/if}
    </div>

    <section class="card" aria-labelledby="debt-history">
      <div class="section-heading"><h2 id="debt-history">Remboursements</h2></div>
      {#if operations.length === 0}
        <Empty title="Aucun remboursement">
          Enregistre un premier versement, ou automatise-le chaque mois.
        </Empty>
      {:else}
        <ul class="ops">
          {#each operations as operation (operation.id)}<OperationRow {operation} />{/each}
        </ul>
      {/if}
    </section>

    {#if row.plan && row.plan.schedule.length > 0}
      <details class="card schedule">
        <summary>Échéancier prévu ({row.plan.months} mois)</summary>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Mois</th><th scope="col">Versement</th><th scope="col">Intérêts</th><th
                  scope="col"
                >
                  Reste
                </th>
              </tr>
            </thead>
            <tbody>
              {#each row.plan.schedule as line (line.date)}
                <tr>
                  <td>{shortMonthYear(line.date)}</td>
                  <td><Amount cents={line.payment} /></td>
                  <td><Amount cents={line.interest} /></td>
                  <td><Amount cents={line.remaining} /></td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </details>
    {/if}
  </div>
{/if}
