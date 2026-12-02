<script lang="ts">
  import { CATEGORY_EMOJIS, CATEGORY_LABELS, type Operation } from '../domain';
  import OperationForm from '../forms/OperationForm.svelte';
  import { deleteOperationWithUndo } from '../lib/actions';
  import { haptic } from '../lib/haptics';
  import { sheets } from '../lib/sheet.svelte';
  import { app } from '../lib/store.svelte';
  import Amount from './Amount.svelte';
  import Icon from './Icon.svelte';

  let { operation, showAccount = true }: { operation: Operation; showAccount?: boolean } = $props();

  // Glisser vers la gauche : supprimer ; vers la droite : modifier
  const THRESHOLD = 88;
  let offset = $state(0);
  let dragging = $state(false);
  let start: { x: number; y: number } | null = null;
  let locked: 'x' | 'y' | null = null;
  let armed = false;

  const edit = (): void => sheets.open('Modifier l’opération', OperationForm, { operation });

  function down(event: PointerEvent): void {
    if (event.pointerType === 'mouse') return;
    start = { x: event.clientX, y: event.clientY };
    locked = null;
  }
  function move(event: PointerEvent): void {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!locked && Math.hypot(dx, dy) > 8) locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (locked !== 'x') return;
    if (!dragging) {
      dragging = true;
      try {
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      } catch {
        /* pointeur déjà relâché */
      }
    }
    offset = Math.max(-160, Math.min(160, dx));
    const past = Math.abs(offset) > THRESHOLD;
    if (past !== armed) {
      armed = past;
      if (past) haptic(8);
    }
  }
  async function up(): Promise<void> {
    const final = offset;
    start = null;
    dragging = false;
    armed = false;
    offset = 0;
    if (locked !== 'x') return;
    if (final < -THRESHOLD) await deleteOperationWithUndo(operation);
    else if (final > THRESHOLD) edit();
  }
  function click(event: MouseEvent): void {
    // Un glissement n'est pas un clic
    if (locked === 'x') {
      event.preventDefault();
      locked = null;
      return;
    }
    edit();
  }
</script>

<li class="op-row" class:is-dragging={dragging}>
  <div class="op-actions" aria-hidden="true">
    <span class="op-action op-action--edit" class:is-armed={offset > THRESHOLD}>
      <Icon name="pencil" size={20} /> Modifier
    </span>
    <span class="op-action op-action--delete" class:is-armed={offset < -THRESHOLD}>
      Supprimer <Icon name="trash" size={20} />
    </span>
  </div>
  <button
    type="button"
    class="op"
    style:transform={offset ? `translateX(${offset}px)` : undefined}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onclick={click}
  >
    <span class="op-icon" title={CATEGORY_LABELS[operation.category]} aria-hidden="true">
      {CATEGORY_EMOJIS[operation.category]}
    </span>
    <span class="op-main">
      <span class="op-label">{operation.label}</span>
      <span class="op-meta">
        {CATEGORY_LABELS[operation.category]}{#if showAccount}
          · {app.accountName(operation.accountId)}{/if}
        {#if operation.recurringId !== null}<span class="tag">
            <Icon name="repeat" size={12} /> auto
          </span>{/if}
        {#if operation.date > app.today}<span class="tag tag--future">à venir</span>{/if}
      </span>
    </span>
    <Amount cents={operation.amountCents} signed tone class="op-amount" />
  </button>
  <span class="op-hover-actions">
    <button type="button" class="icon-btn" onclick={edit} aria-label="Modifier « {operation.label} »">
      <Icon name="pencil" size={18} />
    </button>
    <button
      type="button"
      class="icon-btn"
      onclick={() => deleteOperationWithUndo(operation)}
      aria-label="Supprimer « {operation.label} »"
    >
      <Icon name="trash" size={18} />
    </button>
  </span>
</li>
