<script lang="ts">
  import {
    BUSINESS_DAY_RULES,
    BUSINESS_DAY_RULE_LABELS,
    CATEGORY_EMOJIS,
    CATEGORY_LABELS,
    FREQUENCY_LABELS,
    OPERATION_CATEGORIES,
    RECURRENCE_FREQUENCIES,
    defaultBusinessDayRule,
    guessCategory,
    signedAmount,
    sortAccountsByName,
    withNextDueDate,
    type BusinessDayRule,
    type OperationCategory,
    type RecurrenceFrequency,
    type RecurringOperation,
  } from '../domain';
  import { centsToInput, parseEuros } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import AmountInput from './AmountInput.svelte';
  import Direction from './Direction.svelte';

  let { recurring, income: initialIncome = false }: { recurring?: RecurringOperation; income?: boolean } =
    $props();

  const accounts = $derived(sortAccountsByName(app.data.accounts));
  const linked = recurring !== undefined && (recurring.debtId !== null || recurring.goalId !== null);
  let income = $state(recurring ? recurring.amountCents > 0 : initialIncome);
  let amount = $state(recurring ? centsToInput(recurring.amountCents) : '');
  let label = $state(recurring?.label ?? '');
  let account = $state<number | undefined>(
    recurring?.accountId ?? sortAccountsByName(app.data.accounts)[0]?.id,
  );
  let frequency = $state<RecurrenceFrequency>(recurring?.frequency ?? 'monthly');
  let nextDueDate = $state(recurring?.nextDueDate ?? app.today);
  let endDate = $state(recurring?.endDate ?? '');
  let active = $state(recurring?.active ?? true);
  let manualCategory = $state(recurring !== undefined);
  let category = $state<OperationCategory>(recurring?.category ?? 'other');
  let manualRule = $state(recurring !== undefined);
  let rule = $state<BusinessDayRule>(recurring?.businessDayRule ?? defaultBusinessDayRule(initialIncome));
  let error = $state('');

  $effect(() => {
    if (!manualCategory) category = guessCategory(label, income);
  });
  $effect(() => {
    if (!manualRule) rule = defaultBusinessDayRule(income);
  });

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents === 0) return void (error = 'Le montant doit être supérieur à zéro.');
    if (account === undefined) return void (error = 'Choisis un compte.');
    if (endDate && endDate < nextDueDate)
      return void (error = 'La fin doit venir après la prochaine échéance.');

    const base = recurring ?? { debtId: null, goalId: null, createdAt: '', dayOfMonth: 1 };
    // Changer la date fixe le jour du mois des échéances suivantes
    const dated =
      recurring && recurring.nextDueDate === nextDueDate
        ? base
        : withNextDueDate({ ...base, nextDueDate }, nextDueDate);
    await app.mutate(() =>
      repo.saveRecurring({
        ...dated,
        nextDueDate,
        accountId: account!,
        label: label.trim(),
        amountCents: signedAmount(cents, income),
        category,
        frequency,
        endDate: endDate || null,
        active,
        businessDayRule: rule,
      } as RecurringOperation),
    );
    haptic();
    await sheets.close();
    toasts.show(
      recurring ? 'Automatisation modifiée.' : "Automatisation ajoutée : elle s'appliquera toute seule.",
    );
  }

  async function remove(): Promise<void> {
    if (
      !recurring ||
      !confirm(`Supprimer l'automatisation « ${recurring.label} » ? Les opérations déjà créées restent.`)
    )
      return;
    await app.mutate(() => repo.deleteRecurring(recurring.id));
    haptic([10, 40, 10]);
    await sheets.close();
    toasts.show('Automatisation supprimée.');
  }
</script>

{#if accounts.length === 0}
  <p class="help">Ajoute d'abord un compte depuis l'accueil.</p>
{:else}
  <form class="form" onsubmit={submit}>
    {#if !linked}<Direction bind:income />{/if}
    <div class="field">
      <label class="label" for="rec-amount">Montant</label>
      <AmountInput id="rec-amount" bind:value={amount} autofocus={!recurring} />
    </div>
    <div class="field">
      <label class="label" for="rec-label">Libellé</label>
      <input
        id="rec-label"
        class="input"
        bind:value={label}
        required
        maxlength="255"
        placeholder="Loyer, salaire, Netflix…"
        autocomplete="off"
        readonly={linked}
      />
    </div>
    <div class="field-row">
      <div class="field">
        <label class="label" for="rec-frequency">Fréquence</label>
        <select id="rec-frequency" class="input" bind:value={frequency}>
          {#each RECURRENCE_FREQUENCIES as f (f)}<option value={f}>{FREQUENCY_LABELS[f]}</option>{/each}
        </select>
      </div>
      <div class="field">
        <label class="label" for="rec-account">Compte</label>
        <select id="rec-account" class="input" bind:value={account}>
          {#each accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
        </select>
      </div>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="label" for="rec-next">Prochaine échéance</label>
        <input id="rec-next" class="input" type="date" bind:value={nextDueDate} required />
      </div>
      <div class="field">
        <label class="label" for="rec-end">Fin (facultatif)</label>
        <input id="rec-end" class="input" type="date" bind:value={endDate} min={nextDueDate} />
      </div>
    </div>
    <p class="help">
      Le jour du mois de l'échéance est gardé : un prélèvement du 31 passe le 28 février puis revient le 31
      mars.
    </p>
    {#if !linked}
      <div class="field">
        <label class="label" for="rec-category">
          Catégorie {#if !manualCategory}<span class="badge">devinée</span>{/if}
        </label>
        <select
          id="rec-category"
          class="input"
          bind:value={category}
          onchange={() => (manualCategory = true)}
        >
          {#each OPERATION_CATEGORIES as c (c)}<option value={c}>
              {CATEGORY_EMOJIS[c]}
              {CATEGORY_LABELS[c]}
            </option>{/each}
        </select>
      </div>
    {/if}
    <div class="field">
      <label class="label" for="rec-rule">Un week-end ou un jour férié</label>
      <select id="rec-rule" class="input" bind:value={rule} onchange={() => (manualRule = true)}>
        {#each BUSINESS_DAY_RULES as r (r)}<option value={r}>{BUSINESS_DAY_RULE_LABELS[r]}</option>{/each}
      </select>
    </div>
    <label class="switch">
      <input type="checkbox" role="switch" bind:checked={active} />
      <span>Active</span>
    </label>
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="form-actions">
      {#if recurring}<button type="button" class="btn btn-danger-ghost" onclick={remove}>
          Supprimer
        </button>{/if}
      <button class="btn btn-primary">{recurring ? 'Enregistrer' : 'Automatiser'}</button>
    </div>
  </form>
{/if}
