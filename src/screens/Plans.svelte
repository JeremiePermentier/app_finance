<script lang="ts">
  import { debtFree, MonthlyBudget, type DebtFreePlan } from '../domain';
  import { debtRows, goalRows, remainingOf, type DebtRow } from '../domain/overview';
  import DebtForm from '../forms/DebtForm.svelte';
  import GoalForm from '../forms/GoalForm.svelte';
  import { centsToInput, monthYear, MonthYear, parseEuros, percent, shortMonthYear } from '../lib/format';
  import { href, router } from '../lib/router.svelte';
  import { sheets } from '../lib/sheet.svelte';
  import { app } from '../lib/store.svelte';
  import Amount from '../ui/Amount.svelte';
  import Empty from '../ui/Empty.svelte';
  import Icon from '../ui/Icon.svelte';
  import PageHeader from '../ui/PageHeader.svelte';
  import Ring from '../ui/Ring.svelte';

  let tab = $state<'objectifs' | 'dettes'>(
    router.route.query.get('vue') === 'dettes' ? 'dettes' : 'objectifs',
  );
  let showCompleted = $state(false);

  $effect(() => {
    router.navigate(tab === 'dettes' ? '/objectifs?vue=dettes' : '/objectifs', { replace: true });
  });

  const goals = $derived(goalRows(app.data, app.today, showCompleted));
  const debts = $derived(debtRows(app.data, app.today, true));
  const current = $derived(debts.filter((d) => !d.isRepaid));
  const remaining = $derived(remainingOf(current));
  const currentMonthly = $derived(current.reduce((sum, d) => sum + d.monthly, 0));
  const capacity = $derived(MonthlyBudget.fromRecurring(app.data.recurrings).capacityCents);

  // Budget du plan « libre de toute dette » : par défaut, les versements actuels
  let budgetInput = $state<string | null>(null);
  const budget = $derived(budgetInput === null ? currentMonthly : (parseEuros(budgetInput) ?? 0));
  const plan = $derived<DebtFreePlan<DebtRow> | null>(
    current.length > 0 && budget > 0 ? debtFree(current, budget, app.today) : null,
  );

  function selectTab(next: typeof tab): void {
    tab = next;
  }
  function onTabKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      selectTab(tab === 'objectifs' ? 'dettes' : 'objectifs');
      document.getElementById(`tab-${tab}`)?.focus();
    }
  }
</script>

<PageHeader title="Objectifs & dettes">
  {#snippet actions()}
    <button
      type="button"
      class="icon-btn"
      onclick={() =>
        tab === 'dettes' ? sheets.open('Nouvelle dette', DebtForm) : sheets.open('Nouvel objectif', GoalForm)}
      aria-label={tab === 'dettes' ? 'Nouvelle dette' : 'Nouvel objectif'}
    >
      <Icon name="plus" />
    </button>
  {/snippet}
</PageHeader>

<div class="tabs" role="tablist" aria-label="Objectifs ou dettes">
  <button
    id="tab-objectifs"
    role="tab"
    type="button"
    aria-selected={tab === 'objectifs'}
    aria-controls="panel-objectifs"
    tabindex={tab === 'objectifs' ? 0 : -1}
    onclick={() => selectTab('objectifs')}
    onkeydown={onTabKey}
  >
    Objectifs d'épargne
  </button>
  <button
    id="tab-dettes"
    role="tab"
    type="button"
    aria-selected={tab === 'dettes'}
    aria-controls="panel-dettes"
    tabindex={tab === 'dettes' ? 0 : -1}
    onclick={() => selectTab('dettes')}
    onkeydown={onTabKey}
  >
    À rembourser
  </button>
</div>

{#if tab === 'objectifs'}
  <div id="panel-objectifs" role="tabpanel" aria-labelledby="tab-objectifs" class="stack">
    <label class="switch switch--inline">
      <input type="checkbox" role="switch" bind:checked={showCompleted} />
      <span>Objectifs achetés</span>
    </label>
    {#if goals.length === 0}
      <Empty title={showCompleted ? 'Aucun achat fait' : 'Aucun objectif'}>
        {#if !showCompleted}
          <p>Un aspirateur, des vacances ? Prévois l'achat et mets de côté chaque mois.</p>
          <button
            type="button"
            class="btn btn-primary"
            onclick={() => sheets.open('Nouvel objectif', GoalForm)}
          >
            Ajouter un objectif
          </button>
        {/if}
      </Empty>
    {:else}
      <ul class="cards">
        {#each goals as row (row.goal.id)}
          <li class="card goal-card" style="--accent-local: var(--c-{row.goal.color})">
            <a class="card-link" href={href(`/objectifs/${row.goal.id}`)}>
              <Ring percent={row.progressPercent} color={row.goal.color} size={64} />
              <span class="goal-card-body">
                <span class="card-title">{row.goal.emoji ?? ''} {row.goal.name}</span>
                <span class="card-amount">
                  <Amount cents={row.savedCents} />
                  <small>sur <Amount cents={row.goal.targetCents} round /></small>
                </span>
                <span class="card-meta">
                  {#if row.isCompleted}Acheté 🎉
                  {:else if row.isReached}Objectif atteint 🎉
                  {:else if row.automated > 0 && row.eta}<Icon name="repeat" size={14} />
                    <Amount cents={row.automated} round />/mois → {monthYear(row.eta)}
                  {:else if row.needed}<Amount cents={row.needed} round />/mois pour le {row.goal.targetDate
                      ? shortMonthYear(row.goal.targetDate)
                      : ''}
                  {:else}Pas de versement prévu{/if}
                </span>
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{:else}
  <div id="panel-dettes" role="tabpanel" aria-labelledby="tab-dettes" class="stack">
    {#if debts.length === 0}
      <Empty title="Rien à rembourser">
        <p>
          Un prêt, un crédit, de l'argent avancé par un proche ? Ajoute-le pour savoir en combien de temps tu
          peux le rembourser.
        </p>
        <button type="button" class="btn btn-primary" onclick={() => sheets.open('Nouvelle dette', DebtForm)}>
          Ajouter une dette
        </button>
      </Empty>
    {:else}
      {#if remaining > 0}
        <section class="card freedom" aria-labelledby="freedom-title">
          <div>
            <p class="kicker" id="freedom-title">Libre de toute dette</p>
            {#if plan}
              <p class="freedom-date" data-testid="debt-free">{MonthYear(plan.date)}</p>
              <p>
                <Amount cents={remaining} /> remboursés en <strong>{plan.months} mois</strong> avec <Amount
                  cents={budget}
                  round
                /> par mois{#if plan.interest > 0}, dont <Amount cents={plan.interest} round /> d'intérêts{/if}.
              </p>
            {:else if budget > 0}
              <p class="freedom-date">Jamais à ce rythme</p>
              <p>
                <Amount cents={budget} round /> par mois ne couvrent pas les intérêts : augmente le budget.
              </p>
            {:else}
              <p class="freedom-date"><Amount cents={remaining} /></p>
              <p>Aucun versement prévu : choisis un budget mensuel pour voir quand tout sera remboursé.</p>
            {/if}
          </div>
          <div class="field">
            <label class="label" for="debt-budget">Budget remboursements par mois</label>
            <div class="input-euro">
              <input
                id="debt-budget"
                class="input"
                type="text"
                inputmode="decimal"
                value={budgetInput ?? centsToInput(currentMonthly)}
                oninput={(e) => (budgetInput = e.currentTarget.value)}
              />
              <span aria-hidden="true">€</span>
            </div>
            <p class="help">
              Aujourd'hui : <Amount cents={currentMonthly} round />/mois.
              {#if capacity > 0}Ta capacité (revenus − charges fixes) : <Amount
                  cents={capacity}
                  round
                />/mois.{/if}
              Méthode avalanche : le surplus va d'abord à la dette au taux le plus élevé.
            </p>
          </div>
          {#if plan && plan.payoffs.length > 1}
            <ol class="freedom-steps">
              {#each plan.payoffs as payoff (payoff.debt.id)}
                <li><strong>{payoff.debt.name}</strong> soldée en {shortMonthYear(payoff.date)}</li>
              {/each}
            </ol>
          {/if}
        </section>
      {/if}
      <ul class="cards">
        {#each debts as row (row.id)}
          <li class="card" class:is-done={row.isRepaid}>
            <a class="card-link card-link--column" href={href(`/dettes/${row.id}`)}>
              <span class="card-title">{row.name}</span>
              {#if row.debt.creditor || row.annualRate > 0}
                <span class="card-meta">
                  {row.debt.creditor ? `Auprès de ${row.debt.creditor}` : ''}{row.debt.creditor &&
                  row.annualRate > 0
                    ? ' · '
                    : ''}{row.annualRate > 0 ? percent(row.annualRate) : ''}
                </span>
              {/if}
              <span class="card-amount">
                <Amount cents={row.remainingCents} />
                <small>sur <Amount cents={row.debt.amountCents} round /></small>
              </span>
              <progress class="progress" value={row.progressPercent} max="100" aria-label="Remboursé">
                {row.progressPercent} %
              </progress>
              <span class="card-meta">
                {#if row.isRepaid}<span class="badge badge--success">Remboursée</span>
                {:else if row.plan}<Amount cents={row.monthly} round />/mois{#if row.automated}
                    <span class="tag"><Icon name="repeat" size={12} /> auto</span>{/if} → fini en
                  <strong>{monthYear(row.plan.endDate)}</strong>
                {:else if row.monthly > 0}<Amount cents={row.monthly} round />/mois ne couvrent pas les
                  intérêts
                {:else}Pas de versement prévu{/if}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/if}
