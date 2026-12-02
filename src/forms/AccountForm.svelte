<script lang="ts">
  import type { BankAccount, WidgetColor } from '../domain';
  import { centsToInput, parseEuros } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import AmountInput from './AmountInput.svelte';
  import ColorPicker from './ColorPicker.svelte';

  let { account }: { account?: BankAccount } = $props();

  let name = $state(account?.name ?? '');
  let opening = $state(
    account ? (account.openingBalanceCents < 0 ? '-' : '') + centsToInput(account.openingBalanceCents) : '',
  );
  let color = $state<WidgetColor>(account?.color ?? 'plum');
  let error = $state('');

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const negative = opening.trim().startsWith('-');
    const cents = opening.trim() === '' ? 0 : parseEuros(opening.replace(/^\s*-/, ''));
    if (cents === null) return void (error = 'Montant invalide.');
    await app.mutate(() =>
      repo.saveAccount({
        ...(account ?? { createdAt: '' }),
        name: name.trim(),
        openingBalanceCents: negative ? -cents : cents,
        color,
      }),
    );
    haptic();
    await sheets.close();
    toasts.show(account ? 'Compte modifié.' : 'Compte ajouté.');
  }

  async function remove(): Promise<void> {
    if (!account) return;
    const count = app.data.operations.filter((o) => o.accountId === account.id).length;
    if (!confirm(`Supprimer « ${account.name} » et ses ${count} opération(s) ? C'est définitif.`)) return;
    await app.mutate(() => repo.deleteAccount(account.id));
    haptic([10, 40, 10]);
    await sheets.close();
    toasts.show('Compte supprimé.');
  }
</script>

<form class="form" onsubmit={submit}>
  <div class="field">
    <label class="label" for="account-name">Nom</label>
    <!-- svelte-ignore a11y_autofocus -->
    <input
      id="account-name"
      class="input"
      bind:value={name}
      required
      maxlength="100"
      placeholder="Compte courant, Livret A…"
      autofocus
    />
  </div>
  <div class="field">
    <label class="label" for="account-opening">Solde d'ouverture</label>
    <AmountInput id="account-opening" bind:value={opening} required={false} />
    <p class="help">Le solde du compte au moment où tu l'ajoutes (précède-le d'un « - » s'il est négatif).</p>
  </div>
  <ColorPicker bind:value={color} name="account-color" />
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  <div class="form-actions">
    {#if account}
      <button type="button" class="btn btn-danger-ghost" onclick={remove}>Supprimer</button>
    {/if}
    <button class="btn btn-primary">{account ? 'Enregistrer' : 'Ajouter le compte'}</button>
  </div>
</form>
