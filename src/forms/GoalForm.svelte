<script lang="ts">
  import type { SavingsGoal, WidgetColor } from '../domain';
  import { centsToInput, parseEuros } from '../lib/format';
  import { haptic } from '../lib/haptics';
  import { router } from '../lib/router.svelte';
  import { sheets } from '../lib/sheet.svelte';
  import { app, repo } from '../lib/store.svelte';
  import { toasts } from '../lib/toast.svelte';
  import AmountInput from './AmountInput.svelte';
  import ColorPicker from './ColorPicker.svelte';

  let { goal }: { goal?: SavingsGoal } = $props();

  const EMOJIS = ['🎯', '🏖️', '🚗', '🏠', '💻', '📱', '🎁', '🧹', '✈️', '🎓', '💍', '🛋️'];
  let name = $state(goal?.name ?? '');
  let emoji = $state(goal?.emoji ?? '🎯');
  let target = $state(goal ? centsToInput(goal.targetCents) : '');
  let targetDate = $state(goal?.targetDate ?? '');
  let color = $state<WidgetColor>(goal?.color ?? 'teal');
  let error = $state('');

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const cents = parseEuros(target);
    if (cents === null || cents === 0) return void (error = 'Le montant doit être supérieur à zéro.');
    const id = await app.mutate(() =>
      repo.saveGoal({
        ...(goal ?? { createdAt: '', completedAt: null }),
        name: name.trim(),
        emoji: emoji.trim() || null,
        targetCents: cents,
        targetDate: targetDate || null,
        color,
      }),
    );
    haptic();
    await sheets.close();
    toasts.show(goal ? 'Objectif modifié.' : 'Objectif ajouté.');
    if (!goal) router.navigate(`/objectifs/${id}`);
  }

  async function remove(): Promise<void> {
    if (
      !goal ||
      !confirm(`Supprimer « ${goal.name} » ? Les versements déjà faits restent dans les opérations.`)
    )
      return;
    await app.mutate(() => repo.deleteGoal(goal.id));
    haptic([10, 40, 10]);
    await sheets.close();
    router.navigate('/objectifs');
    toasts.show('Objectif supprimé.');
  }
</script>

<form class="form" onsubmit={submit}>
  <div class="field">
    <label class="label" for="goal-name">Pour quoi ?</label>
    <!-- svelte-ignore a11y_autofocus -->
    <input
      id="goal-name"
      class="input"
      bind:value={name}
      required
      maxlength="100"
      placeholder="Un aspirateur, des vacances…"
      autofocus
    />
  </div>
  <fieldset class="field">
    <legend class="label">Emoji</legend>
    <div class="emoji-picker">
      {#each EMOJIS as e (e)}
        <label class="emoji-option">
          <input type="radio" name="goal-emoji" value={e} bind:group={emoji} /><span>{e}</span>
        </label>
      {/each}
      <input class="input emoji-custom" aria-label="Autre emoji" bind:value={emoji} maxlength="16" />
    </div>
  </fieldset>
  <div class="field-row">
    <div class="field">
      <label class="label" for="goal-target">Montant visé</label>
      <AmountInput id="goal-target" bind:value={target} />
    </div>
    <div class="field">
      <label class="label" for="goal-date">Pour le (facultatif)</label>
      <input id="goal-date" class="input" type="date" bind:value={targetDate} />
    </div>
  </div>
  <ColorPicker bind:value={color} name="goal-color" />
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  <div class="form-actions">
    {#if goal}<button type="button" class="btn btn-danger-ghost" onclick={remove}>Supprimer</button>{/if}
    <button class="btn btn-primary">{goal ? 'Enregistrer' : "Ajouter l'objectif"}</button>
  </div>
</form>
