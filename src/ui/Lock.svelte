<script lang="ts">
  import { haptic } from '../lib/haptics';
  import { verifyPin } from '../lib/pin';
  import { app } from '../lib/store.svelte';
  import Icon from './Icon.svelte';

  let { onunlock }: { onunlock: () => void } = $props();
  let pin = $state('');
  let error = $state(false);
  let busy = $state(false);

  async function check(): Promise<void> {
    if (!app.pin || busy) return;
    busy = true;
    const ok = await verifyPin(pin, app.pin);
    busy = false;
    if (ok) onunlock();
    else {
      error = true;
      pin = '';
      haptic([30, 50, 30]);
    }
  }

  function press(digit: string): void {
    error = false;
    if (pin.length < 6) pin += digit;
    if (pin.length >= 4) void check();
  }
</script>

<div class="lock" role="dialog" aria-modal="true" aria-labelledby="lock-title">
  <div class="lock-icon" aria-hidden="true"><Icon name="lock" size={32} /></div>
  <h1 id="lock-title">Finances</h1>
  <p class:form-error={error} aria-live="assertive">{error ? 'Code incorrect' : 'Saisis ton code'}</p>
  <div class="lock-dots" aria-hidden="true">
    {#each Array(Math.max(4, pin.length)) as _, i (i)}<span class:is-filled={i < pin.length}></span>{/each}
  </div>
  <label class="visually-hidden" for="lock-input">Code PIN</label>
  <!-- svelte-ignore a11y_autofocus -->
  <input
    id="lock-input"
    class="visually-hidden"
    type="password"
    inputmode="numeric"
    autocomplete="current-password"
    maxlength="6"
    autofocus
    value={pin}
    oninput={(e) => {
      pin = e.currentTarget.value.replace(/\D/g, '');
      error = false;
      if (pin.length >= 4) void check();
    }}
  />
  <div class="keypad">
    {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as digit (digit)}
      <button type="button" onclick={() => press(digit)}>{digit}</button>
    {/each}
    <span></span>
    <button type="button" onclick={() => press('0')}>0</button>
    <button type="button" onclick={() => (pin = pin.slice(0, -1))} aria-label="Effacer">
      <Icon name="back" />
    </button>
  </div>
</div>
