<script lang="ts">
  import { MonthlyBudget, sortOperationsDesc } from '../domain';
  import { goalRows } from '../domain/overview';
  import GoalForm from '../forms/GoalForm.svelte';
  import TransferForm from '../forms/TransferForm.svelte';
  import { formatDate, monthYear } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import Amount from '../ui/Amount.svelte';
  import Empty from '../ui/Empty.svelte';
  import Icon from '../ui/Icon.svelte';
  import OperationRow from '../ui/OperationRow.svelte';
  import PageHeader from '../ui/PageHeader.svelte';
  import Ring from '../ui/Ring.svelte';
  import Simulator from '../ui/Simulator.svelte';

  let { id }: { id: number } = $props();

  const row = $derived(
    [...goalRows(app.data, app.today, false), ...goalRows(app.data, app.today, true)].find(
      (r) => r.goal.id === id,
    ),
  );
  const operations = $derived(sortOperationsDesc(app.data.operations.filter((o) => o.goalId === id)));
  const free = $derived(MonthlyBudget.fromRecurring(app.data.recurrings).freeCents);
  const suggested = $derived(row ? (row.needed ?? Math.ceil(row.remainingCents / 6 / 100) * 100) : 0);
  // Arrondi à l'euro supérieur : le curseur ne doit pas annoncer un mois de plus que le plan
  const start = $derived(row ? Math.ceil((row.automated || suggested) / 100) * 100 : 0);

  function deposit(monthly: boolean): void {
    if (!row) return;
    sheets.open(monthly ? 'Automatiser l’épargne' : 'Mettre de côté', TransferForm, {
      target: { kind: 'goal', goal: row.goal },
      suggestedCents: Math.min(row.automated || suggested, row.remainingCents) || null,
      monthly,
    });
  }

  async function toggleCompleted(): Promise<void> {
    if (!row) return;
    await app.mutate(() => repo.toggleGoalCompleted(row.goal.id));
    haptic(row.isCompleted ? 10 : [10, 30, 10, 30, 10]);
    toasts.show(row.isCompleted ? 'Objectif remis en cours.' : 'Bravo pour cet achat ! 🎉');
  }
</script>

{#if !row}
  <PageHeader title="Objectif" back="/objectifs" />
  <Empty title="Objectif introuvable">Il a peut-être été supprimé.</Empty>
{:else}
  <PageHeader title="{row.goal.emoji ?? ''} {row.goal.name}" back="/objectifs">
    {#snippet actions()}
      <button
        type="button"
        class="icon-btn"
        onclick={() => sheets.open('Modifier l’objectif', GoalForm, { goal: row.goal })}
        aria-label="Modifier l'objectif"
      >
        <Icon name="pencil" />
      </button>
    {/snippet}
  </PageHeader>

  <div class="stack">
    <div class="grid-2">
      <section
        class="card hero"
        style="--accent-local: var(--c-{row.goal.color})"
        aria-labelledby="goal-saved"
      >
        <div class="goal-hero">
          <Ring percent={row.progressPercent} color={row.goal.color} size={96} />
          <div>
            <p class="kicker" id="goal-saved">Mis de côté</p>
            <p class="hero-value" data-testid="goal-saved"><Amount cents={row.savedCents} /></p>
            <p class="hero-meta">
              sur <Amount cents={row.goal.targetCents} /> · il manque
              <strong><Amount cents={row.remainingCents} /></strong>
            </p>
          </div>
        </div>
        {#if row.isReached}
          <p class="hero-meta">🎉 Objectif atteint : tu peux acheter « {row.goal.name} » !</p>
        {:else}
          <ul class="plan-list">
            {#if row.needed}
              <li>
                Pour le <strong>{formatDate(row.goal.targetDate!)}</strong> : mets de côté
                <strong><Amount cents={row.needed} /></strong>
                par mois{#if row.monthsLeft && row.monthsLeft > 0}&nbsp;pendant {row.monthsLeft} mois{/if}.
              </li>
            {/if}
            {#if row.automated > 0 && row.eta}
              <li>
                <Icon name="repeat" size={16} /> Épargne automatique : <Amount cents={row.automated} />/mois →
                objectif atteint en <strong>{monthYear(row.eta)}</strong>
                {#if row.onTrack === false}<span class="badge badge--warning">
                    trop tard pour la date visée
                  </span>{:else if row.onTrack}<span class="badge badge--success">dans les temps</span>{/if}
              </li>
            {/if}
            {#if free > 0}<li>Ton reste à vivre mensuel : <Amount cents={free} round />.</li>{/if}
          </ul>
        {/if}
        <div class="hero-actions">
          {#if !row.isReached && !row.isCompleted}
            <button type="button" class="btn btn-primary" onclick={() => deposit(false)}>
              Mettre de côté
            </button>
            <button type="button" class="btn btn-secondary" onclick={() => deposit(true)}>
              <Icon name="repeat" size={18} />
              {row.automated ? 'Modifier l’automatisation' : 'Automatiser'}
            </button>
          {/if}
          <button
            type="button"
            class="btn {row.isReached && !row.isCompleted ? 'btn-primary' : 'btn-ghost'}"
            onclick={toggleCompleted}
          >
            {row.isCompleted ? 'Remettre en cours' : 'Acheté !'}
          </button>
        </div>
      </section>

      {#if !row.isReached}
        {#key row.remainingCents}
          <Simulator
            title="À quel rythme ?"
            label="Je mets de côté chaque mois"
            dateLabel="Achat possible en"
            remainingCents={row.remainingCents}
            rate={0}
            {start}
            min={100}
            max={Math.max(row.remainingCents, 1000)}
            step={100}
          />
        {/key}
      {/if}
    </div>

    <section class="card" aria-labelledby="goal-history">
      <div class="section-heading"><h2 id="goal-history">Versements</h2></div>
      {#if operations.length === 0}
        <Empty title="Aucun versement">Mets une première somme de côté, ou automatise-la chaque mois.</Empty>
      {:else}
        <ul class="ops">
          {#each operations as operation (operation.id)}<OperationRow {operation} />{/each}
        </ul>
      {/if}
    </section>
  </div>
{/if}
