<script lang="ts">
  import {
    balanceForecast,
    balances,
    CATEGORY_EMOJIS,
    CATEGORY_LABELS,
    daysBetween,
    sortAccountsByName,
    sortOperationsDesc,
  } from '../domain';
  import AccountForm from '../forms/AccountForm.svelte';
  import RecurringForm from '../forms/RecurringForm.svelte';
  import { dayMonth, formatDate, MonthYear, monthYear } from '../lib/format';
  import { href } from '../lib/router.svelte';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import { loadDemo } from '../data/demo';
  import { DEMO } from '../lib/demo';
  import Amount from '../ui/Amount.svelte';
  import Empty from '../ui/Empty.svelte';
  import ForecastChart from '../ui/ForecastChart.svelte';
  import Icon from '../ui/Icon.svelte';
  import OperationRow from '../ui/OperationRow.svelte';
  import PageHeader from '../ui/PageHeader.svelte';
  import Ring from '../ui/Ring.svelte';
  import Skeleton from '../ui/Skeleton.svelte';

  let days = $state<30 | 60>(30);
  const view = $derived(app.dashboard);
  const forecast = $derived(
    view ? (days === 30 ? view.forecast : balanceForecast(app.data, app.today, 60)) : null,
  );
  const accounts = $derived(sortAccountsByName(app.data.accounts));
  const accountBalances = $derived(balances(app.data.accounts, app.data.operations, app.today));
  const latest = $derived(
    sortOperationsDesc(app.data.operations.filter((o) => o.date <= app.today)).slice(0, 5),
  );
  const maxSpent = $derived(view?.spending[0]?.cents ?? 0);
  const plannedTotal = $derived(view?.spending.reduce((sum, row) => sum + row.planned, 0) ?? 0);
  const needsBackup = $derived(
    !DEMO &&
      app.data.operations.length > 0 &&
      (app.lastBackupAt === null || daysBetween(app.lastBackupAt.slice(0, 10), app.today) >= 30),
  );

  async function demo(): Promise<void> {
    await app.mutate(() => loadDemo(repo, app.today));
    toasts.show('Données de démonstration chargées.');
  }
</script>

<PageHeader title="Accueil" />

{#if !app.loaded}
  <div class="stack">
    <section class="card hero"><Skeleton lines={3} height={22} /></section>
    <section class="card"><Skeleton lines={4} /></section>
  </div>
{:else if !view || !forecast}
  <section class="welcome">
    <div class="welcome-icon" aria-hidden="true"><Icon name="wallet" size={40} /></div>
    <h2>Bienvenue dans Finances</h2>
    <p>
      Tes comptes, tes automatisations, tes dettes et tes objectifs d'épargne, sur cet appareil uniquement :
      rien ne quitte ton téléphone ou ton ordinateur.
    </p>
    <button type="button" class="btn btn-primary" onclick={() => sheets.open('Nouveau compte', AccountForm)}>
      Ajouter mon premier compte
    </button>
    <button type="button" class="btn btn-ghost" onclick={demo}>Essayer avec des données de démo</button>
  </section>
{:else}
  <div class="stack">
    {#if DEMO}
      <p class="notice" data-testid="demo-notice">
        <Icon name="eye" size={20} />
        <span>Version de démonstration : données d'exemple, en lecture seule.</span>
      </p>
    {/if}
    {#if needsBackup}
      <a class="notice" href={href('/reglages')}>
        <Icon name="download" size={20} />
        <span>
          {app.lastBackupAt
            ? `Dernière sauvegarde le ${formatDate(app.lastBackupAt.slice(0, 10))}.`
            : 'Aucune sauvegarde pour l’instant.'} Pense à exporter tes données.
        </span>
      </a>
    {/if}

    <div class="grid-2">
      <section class="card hero" aria-labelledby="total-title">
        <p class="kicker" id="total-title">Solde total</p>
        <p class="hero-value" data-testid="total">
          <Amount cents={view.total} class={view.total < 0 ? 'is-out' : ''} />
        </p>
        <p class="hero-meta">
          Dans {days} jours, d'après tes automatisations :
          <strong><Amount cents={forecast.end} round /></strong>
          <span
            class="delta"
            class:is-up={forecast.end >= view.total}
            class:is-down={forecast.end < view.total}
          >
            <Icon name={forecast.end >= view.total ? 'up' : 'down'} size={16} />
            <Amount cents={forecast.end - view.total} signed round />
          </span>
        </p>
        <div class="segmented segmented--small" role="radiogroup" aria-label="Période de la prévision">
          <label class:is-active={days === 30}>
            <input type="radio" name="days" value={30} bind:group={days} /> 30 jours
          </label>
          <label class:is-active={days === 60}>
            <input type="radio" name="days" value={60} bind:group={days} /> 60 jours
          </label>
        </div>
        <ForecastChart points={forecast.points} />
        {#if forecast.lowest.balance < 0}
          <p class="alert" role="status">
            <Icon name="alert" size={18} />
            <span>
              Attention : ton solde passerait à <strong><Amount cents={forecast.lowest.balance} /></strong> le {dayMonth(
                forecast.lowest.date,
              )}.
            </span>
          </p>
        {/if}
      </section>

      <section class="card" aria-labelledby="month-title">
        <h2 class="kicker" id="month-title">{MonthYear(view.month)}</h2>
        <ul class="month-totals">
          <li>
            <span>Entrées</span><strong><Amount cents={view.totals.income} round class="is-in" /></strong>
          </li>
          <li>
            <span>Dépenses</span><strong><Amount cents={view.totals.expenses} round class="is-out" /></strong>
          </li>
          <li><span>Mis de côté</span><strong><Amount cents={view.totals.saved} round /></strong></li>
        </ul>
        <h2 class="kicker">Mon mois type</h2>
        {#if view.budget.isEmpty}
          <p class="muted">
            <button
              type="button"
              class="link"
              onclick={() => sheets.open('Nouvelle automatisation', RecurringForm, { income: true })}
            >
              Automatise ton salaire
            </button>
            et tes charges fixes pour connaître ce qu'il te reste chaque mois.
          </p>
        {:else}
          <dl class="budget">
            <div>
              <dt>Revenus fixes</dt>
              <dd><Amount cents={view.budget.incomeCents} round /></dd>
            </div>
            <div>
              <dt>Charges fixes</dt>
              <dd>− <Amount cents={view.budget.fixedExpensesCents} round /></dd>
            </div>
            <div>
              <dt>Remboursements</dt>
              <dd>− <Amount cents={view.budget.repaymentsCents} round /></dd>
            </div>
            <div>
              <dt>Épargne auto</dt>
              <dd>− <Amount cents={view.budget.savingsCents} round /></dd>
            </div>
            <div class="budget-total">
              <dt>Reste à vivre</dt>
              <dd data-testid="free">
                <Amount
                  cents={view.budget.freeCents}
                  round
                  class={view.budget.freeCents < 0 ? 'is-out' : ''}
                />
              </dd>
            </div>
          </dl>
        {/if}
      </section>
    </div>

    <section aria-labelledby="accounts-title">
      <div class="section-heading"><h2 id="accounts-title">Mes comptes</h2></div>
      <ul class="accounts">
        {#each accounts as account (account.id)}
          <li class="account" style="--account: var(--c-{account.color})">
            <a class="account-link" href={href(`/operations?compte=${account.id}`)}>
              <span class="account-name">{account.name}</span>
              <span class="account-balance"><Amount cents={accountBalances.get(account.id) ?? 0} /></span>
            </a>
            <button
              type="button"
              class="icon-btn account-edit"
              onclick={() => sheets.open('Modifier le compte', AccountForm, { account })}
              aria-label="Modifier « {account.name} »"
            >
              <Icon name="pencil" size={18} />
            </button>
          </li>
        {/each}
        <li>
          <button
            type="button"
            class="account account--new"
            onclick={() => sheets.open('Nouveau compte', AccountForm)}
          >
            <Icon name="plus" size={20} /> Ajouter un compte
          </button>
        </li>
      </ul>
    </section>

    <div class="grid-2">
      <section class="card" aria-labelledby="upcoming-title">
        <div class="section-heading">
          <h2 id="upcoming-title">À venir</h2>
          <a class="panel-link" href={href('/automatisations')}>Automatisations</a>
        </div>
        {#if forecast.events.length === 0}
          <Empty title="Rien de prévu">
            <button
              type="button"
              class="link"
              onclick={() => sheets.open('Nouvelle automatisation', RecurringForm)}
            >
              Automatise
            </button>
            loyer, salaire ou abonnements : ils s'ajouteront tout seuls.
          </Empty>
        {:else}
          <ul class="upcoming">
            {#each forecast.events.slice(0, 6) as event, i (i)}
              <li>
                <span class="upcoming-date">
                  <strong>{event.date.slice(8)}</strong>{formatDate(event.date, { month: 'short' })}
                </span>
                <span class="upcoming-label">{event.label}</span>
                <Amount cents={event.amount} signed tone />
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <section class="card" aria-labelledby="spending-title">
        <div class="section-heading">
          <h2 id="spending-title">Dépenses du mois</h2>
          <a class="panel-link" href={href('/operations')}>Opérations</a>
        </div>
        {#if view.spending.length === 0}
          <Empty title="Aucune dépense ce mois-ci">
            Chaque dépense est rangée toute seule dans sa catégorie, d'après son libellé.
          </Empty>
        {:else}
          <ul class="bars" aria-label="Dépenses par catégorie">
            {#each view.spending as row (row.category)}
              <li class="bar">
                <span class="bar-label">{CATEGORY_EMOJIS[row.category]} {CATEGORY_LABELS[row.category]}</span>
                <span class="bar-track">
                  <span
                    class="bar-fill"
                    style="width: {Math.round(((row.cents - row.planned) / maxSpent) * 100)}%"
                  ></span>
                  {#if row.planned > 0}<span
                      class="bar-fill bar-fill--planned"
                      style="width: {Math.round((row.planned / maxSpent) * 100)}%"
                    ></span>{/if}
                </span>
                <span class="bar-value"><Amount cents={row.cents} round /></span>
              </li>
            {/each}
          </ul>
          {#if plannedTotal > 0}
            <p class="bar-legend">
              <span class="bar-key"></span> Dépensé
              <span class="bar-key bar-key--planned"></span> Automatisations d'ici fin {monthYear(
                view.month,
              ).split(' ')[0]} : <strong><Amount cents={plannedTotal} round /></strong>
            </p>
          {/if}
        {/if}
      </section>
    </div>

    <div class="grid-2">
      <section class="card" aria-labelledby="debts-title">
        <div class="section-heading">
          <h2 id="debts-title">À rembourser</h2>
          <a class="panel-link" href={href('/objectifs?vue=dettes')}>Tout voir</a>
        </div>
        {#if view.debts.length === 0}
          <Empty title="Aucune dette en cours">
            Ajoute un prêt ou une avance pour savoir en combien de temps la rembourser.
          </Empty>
        {:else}
          <p class="panel-total"><Amount cents={view.debtsRemaining} /> <span>restent à rembourser</span></p>
          <ul class="mini-list">
            {#each view.debts.slice(0, 3) as row (row.id)}
              <li>
                <a href={href(`/dettes/${row.id}`)}>
                  <span class="mini-name">{row.name}</span>
                  <span class="mini-meta">
                    <Amount cents={row.remainingCents} round /> · {row.plan
                      ? `fini en ${monthYear(row.plan.endDate)}`
                      : 'pas de versement prévu'}
                  </span>
                  <progress class="progress" value={row.progressPercent} max="100" aria-label="Remboursé">
                    {row.progressPercent} %
                  </progress>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <section class="card" aria-labelledby="goals-title">
        <div class="section-heading">
          <h2 id="goals-title">Objectifs d'épargne</h2>
          <a class="panel-link" href={href('/objectifs')}>Tout voir</a>
        </div>
        {#if view.goals.length === 0}
          <Empty title="Aucun objectif">
            Prévois un achat (un aspirateur, des vacances…) et mets de côté chaque mois.
          </Empty>
        {:else}
          <ul class="goal-chips">
            {#each view.goals.slice(0, 4) as row (row.goal.id)}
              <li>
                <a class="goal-chip" href={href(`/objectifs/${row.goal.id}`)}>
                  <Ring percent={row.progressPercent} color={row.goal.color} size={44} />
                  <span>
                    <span class="mini-name">{row.goal.emoji ?? ''} {row.goal.name}</span>
                    <span class="mini-meta">
                      <Amount cents={row.savedCents} round /> / <Amount cents={row.goal.targetCents} round />
                    </span>
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>

    <section class="card" aria-labelledby="latest-title">
      <div class="section-heading">
        <h2 id="latest-title">Dernières opérations</h2>
        <a class="panel-link" href={href('/operations')}>Toutes</a>
      </div>
      {#if latest.length === 0}
        <Empty title="Aucune opération">
          Ajoute une dépense ou un revenu avec le bouton « + » : la catégorie est trouvée toute seule.
        </Empty>
      {:else}
        <ul class="ops">
          {#each latest as operation (operation.id)}<OperationRow {operation} />{/each}
        </ul>
      {/if}
    </section>
  </div>
{/if}
