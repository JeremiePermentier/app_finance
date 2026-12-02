<script lang="ts">
  import {
    CATEGORY_EMOJIS,
    CATEGORY_LABELS,
    OPERATION_CATEGORIES,
    guessCategory,
    signedAmount,
    sortAccountsByName,
    type Operation,
    type OperationCategory,
  } from '../domain';
  import { centsToInput, parseEuros } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import { deleteOperationWithUndo } from '../lib/actions';
  import AmountInput from './AmountInput.svelte';
  import Direction from './Direction.svelte';

  let {
    operation,
    income: initialIncome = false,
    accountId,
  }: { operation?: Operation; income?: boolean; accountId?: number } = $props();

  const accounts = $derived(sortAccountsByName(app.data.accounts));
  let income = $state(operation ? operation.amountCents > 0 : initialIncome);
  let amount = $state(operation ? centsToInput(operation.amountCents) : '');
  let label = $state(operation?.label ?? '');
  let date = $state(operation?.date ?? app.today);
  let account = $state<number | undefined>(
    operation?.accountId ?? accountId ?? sortAccountsByName(app.data.accounts)[0]?.id,
  );
  // Catégorie devinée tant qu'elle n'a pas été choisie à la main
  let manualCategory = $state(operation !== undefined);
  let category = $state<OperationCategory>(operation?.category ?? 'other');
  let error = $state('');

  $effect(() => {
    if (!manualCategory) category = guessCategory(label, income);
  });

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents === 0) return void (error = 'Le montant doit être supérieur à zéro.');
    if (account === undefined) return void (error = 'Choisis un compte.');
    await app.mutate(() =>
      repo.saveOperation({
        ...(operation ?? { recurringId: null, debtId: null, goalId: null, createdAt: '' }),
        accountId: account!,
        label: label.trim(),
        amountCents: signedAmount(cents, income),
        date,
        category,
      }),
    );
    haptic();
    await sheets.close();
    toasts.show(operation ? 'Opération modifiée.' : income ? 'Revenu ajouté.' : 'Dépense ajoutée.');
  }

  async function remove(): Promise<void> {
    if (!operation) return;
    await sheets.close();
    await deleteOperationWithUndo(operation);
  }
</script>

{#if accounts.length === 0}
  <p class="help">Ajoute d'abord un compte depuis l'accueil.</p>
{:else}
  <form class="form" onsubmit={submit}>
    <Direction bind:income />
    <div class="field">
      <label class="label" for="op-amount">Montant</label>
      <AmountInput id="op-amount" bind:value={amount} autofocus={!operation} />
    </div>
    <div class="field">
      <label class="label" for="op-label">Libellé</label>
      <input
        id="op-label"
        class="input"
        bind:value={label}
        required
        maxlength="255"
        placeholder="Courses, loyer, salaire…"
        autocomplete="off"
      />
    </div>
    <div class="field-row">
      <div class="field">
        <label class="label" for="op-date">Date</label>
        <input id="op-date" class="input" type="date" bind:value={date} required />
      </div>
      <div class="field">
        <label class="label" for="op-account">Compte</label>
        <select id="op-account" class="input" bind:value={account} required>
          {#each accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
        </select>
      </div>
    </div>
    <div class="field">
      <label class="label" for="op-category">
        Catégorie {#if !manualCategory}<span class="badge">devinée</span>{/if}
      </label>
      <select id="op-category" class="input" bind:value={category} onchange={() => (manualCategory = true)}>
        {#each OPERATION_CATEGORIES as c (c)}<option value={c}>
            {CATEGORY_EMOJIS[c]}
            {CATEGORY_LABELS[c]}
          </option>{/each}
      </select>
    </div>
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="form-actions">
      {#if operation}<button type="button" class="btn btn-danger-ghost" onclick={remove}>
          Supprimer
        </button>{/if}
      <button class="btn btn-primary">{operation ? 'Enregistrer' : 'Ajouter'}</button>
    </div>
  </form>
{/if}
