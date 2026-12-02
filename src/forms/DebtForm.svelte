<script lang="ts">
  import type { Debt } from '../domain';
  import { centsToInput, parseEuros } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { router } from '../lib/router.svelte';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import AmountInput from './AmountInput.svelte';

  let { debt }: { debt?: Debt } = $props();

  let name = $state(debt?.name ?? '');
  let creditor = $state(debt?.creditor ?? '');
  let amount = $state(debt ? centsToInput(debt.amountCents) : '');
  let rate = $state(debt ? String(debt.annualRate).replace('.', ',') : '0');
  let monthly = $state(debt ? centsToInput(debt.monthlyPaymentCents) : '');
  let error = $state('');

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const cents = parseEuros(amount);
    const annualRate = Number(rate.replace(',', '.') || '0');
    const monthlyCents = monthly.trim() === '' ? null : parseEuros(monthly);
    if (cents === null || cents === 0) return void (error = 'Le montant doit être supérieur à zéro.');
    if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > 100)
      return void (error = 'Le taux doit être entre 0 et 100 %.');
    if (monthlyCents === 0 || (monthly.trim() !== '' && monthlyCents === null))
      return void (error = 'Mensualité invalide.');
    const id = await app.mutate(() =>
      repo.saveDebt({
        ...(debt ?? { createdAt: '' }),
        name: name.trim(),
        creditor: creditor.trim() || null,
        amountCents: cents,
        annualRate,
        monthlyPaymentCents: monthlyCents,
      }),
    );
    haptic();
    await sheets.close();
    toasts.show(debt ? 'Dette modifiée.' : 'Dette ajoutée.');
    if (!debt) router.navigate(`/dettes/${id}`);
  }

  async function remove(): Promise<void> {
    if (
      !debt ||
      !confirm(`Supprimer « ${debt.name} » ? Les remboursements déjà faits restent dans les opérations.`)
    )
      return;
    await app.mutate(() => repo.deleteDebt(debt.id));
    haptic([10, 40, 10]);
    await sheets.close();
    router.navigate('/objectifs?vue=dettes');
    toasts.show('Dette supprimée.');
  }
</script>

<form class="form" onsubmit={submit}>
  <div class="field">
    <label class="label" for="debt-name">Nom</label>
    <!-- svelte-ignore a11y_autofocus -->
    <input
      id="debt-name"
      class="input"
      bind:value={name}
      required
      maxlength="100"
      placeholder="Prêt auto, avance de Léa…"
      autofocus
    />
  </div>
  <div class="field">
    <label class="label" for="debt-creditor">Créancier (facultatif)</label>
    <input
      id="debt-creditor"
      class="input"
      bind:value={creditor}
      maxlength="100"
      placeholder="La banque, un proche…"
    />
  </div>
  <div class="field">
    <label class="label" for="debt-amount">Montant emprunté</label>
    <AmountInput id="debt-amount" bind:value={amount} />
  </div>
  <div class="field-row">
    <div class="field">
      <label class="label" for="debt-rate">Taux annuel</label>
      <div class="input-euro">
        <input id="debt-rate" class="input" type="text" inputmode="decimal" bind:value={rate} />
        <span aria-hidden="true">%</span>
      </div>
    </div>
    <div class="field">
      <label class="label" for="debt-monthly">Mensualité prévue</label>
      <AmountInput id="debt-monthly" bind:value={monthly} required={false} />
    </div>
  </div>
  <p class="help">
    Le taux ne sert qu'aux estimations (durée, coût des intérêts) : il n'est pas ajouté au restant dû.
  </p>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  <div class="form-actions">
    {#if debt}<button type="button" class="btn btn-danger-ghost" onclick={remove}>Supprimer</button>{/if}
    <button class="btn btn-primary">{debt ? 'Enregistrer' : 'Ajouter la dette'}</button>
  </div>
</form>
