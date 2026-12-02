<script lang="ts">
  import { sortAccountsByName, type TransferTarget } from '../domain';
  import { centsToInput, parseEuros } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import AmountInput from './AmountInput.svelte';

  let {
    target,
    suggestedCents = null,
    monthly: initialMonthly = false,
  }: { target: TransferTarget; suggestedCents?: number | null; monthly?: boolean } = $props();

  const accounts = $derived(sortAccountsByName(app.data.accounts));
  const isDebt = target.kind === 'debt';
  let account = $state<number | undefined>(sortAccountsByName(app.data.accounts)[0]?.id);
  let amount = $state(centsToInput(suggestedCents));
  let date = $state(app.today);
  let monthly = $state(initialMonthly);
  let error = $state('');

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents === 0) return void (error = 'Le montant doit être supérieur à zéro.');
    if (account === undefined) return void (error = 'Choisis un compte.');
    const message = await app.mutate(() =>
      repo.recordTransfer({ accountId: account!, amountCents: cents, date, monthly }, target, app.today),
    );
    haptic();
    await sheets.close();
    toasts.show(message);
  }
</script>

{#if accounts.length === 0}
  <p class="help">Ajoute d'abord un compte depuis l'accueil.</p>
{:else}
  <form class="form" onsubmit={submit}>
    <div class="field">
      <label class="label" for="transfer-amount">Montant</label>
      <AmountInput id="transfer-amount" bind:value={amount} autofocus />
    </div>
    <div class="field-row">
      <div class="field">
        <label class="label" for="transfer-account">Depuis le compte</label>
        <select id="transfer-account" class="input" bind:value={account}>
          {#each accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
        </select>
      </div>
      <div class="field">
        <label class="label" for="transfer-date">{monthly ? 'Première échéance' : 'Date'}</label>
        <input id="transfer-date" class="input" type="date" bind:value={date} required />
      </div>
    </div>
    <label class="switch">
      <input type="checkbox" role="switch" bind:checked={monthly} />
      <span>Automatiser chaque mois</span>
    </label>
    {#if monthly}
      <p class="help">
        Une seule automatisation par {isDebt ? 'dette' : 'objectif'} : celle-ci remplace l'actuelle. Le dernier
        versement est ajusté à ce qui reste, puis elle s'arrête.
      </p>
    {/if}
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    <div class="form-actions">
      <button class="btn btn-primary">{isDebt ? 'Enregistrer le remboursement' : 'Mettre de côté'}</button>
    </div>
  </form>
{/if}
