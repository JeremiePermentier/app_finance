<script lang="ts">
  import { hashPin, isValidPin } from '../lib/pin';
  import { sheets } from '../lib/sheet.svelte';
  import { app } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';

  let pin = $state('');
  let again = $state('');
  let error = $state('');

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!isValidPin(pin)) return void (error = 'Le code doit faire 4 à 6 chiffres.');
    if (pin !== again) return void (error = 'Les deux codes sont différents.');
    await app.setPin(await hashPin(pin));
    await sheets.close();
    toasts.show('Code PIN activé.');
  }
</script>

<form class="form" onsubmit={submit}>
  <p class="help">
    Demandé à chaque lancement de l'appli. Il est stocké haché sur cet appareil : en cas d'oubli, il faudra
    réinitialiser les données du navigateur (garde une sauvegarde).
  </p>
  <div class="field">
    <label class="label" for="pin-new">Nouveau code</label>
    <!-- svelte-ignore a11y_autofocus -->
    <input
      id="pin-new"
      class="input input--pin"
      type="password"
      inputmode="numeric"
      autocomplete="new-password"
      maxlength="6"
      bind:value={pin}
      autofocus
    />
  </div>
  <div class="field">
    <label class="label" for="pin-again">Confirmer</label>
    <input
      id="pin-again"
      class="input input--pin"
      type="password"
      inputmode="numeric"
      autocomplete="new-password"
      maxlength="6"
      bind:value={again}
    />
  </div>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  <div class="form-actions"><button class="btn btn-primary">Activer</button></div>
</form>
