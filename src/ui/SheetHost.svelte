<script lang="ts">
  import { tick } from 'svelte';
  import { sheets } from '../lib/sheet.svelte';
  import Icon from './Icon.svelte';

  const top = $derived(sheets.stack.at(-1));
  const panels: Record<number, HTMLElement | undefined> = $state({});
  const panel = $derived(top ? panels[top.id] : undefined);
  let dragY = $state(0);
  let dragging = $state(false);
  let startY = 0;
  let previousFocus: Element | null = null;

  $effect(() => {
    if (!top) return;
    previousFocus ??= document.activeElement;
    void tick().then(() => {
      // Le champ marqué autofocus, sinon la feuille elle-même (annoncée par les lecteurs d'écran)
      const target = panel?.querySelector<HTMLElement>('[autofocus]') ?? panel;
      target?.focus({ preventScroll: true });
    });
    return () => {
      if (sheets.stack.length === 0 && previousFocus instanceof HTMLElement) {
        previousFocus.focus({ preventScroll: true });
        previousFocus = null;
      }
    };
  });

  // Glisser la poignée vers le bas ferme la feuille (mobile)
  function onPointerDown(event: PointerEvent): void {
    dragging = true;
    startY = event.clientY;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      /* pointeur déjà relâché */
    }
  }
  function onPointerMove(event: PointerEvent): void {
    if (dragging) dragY = Math.max(0, event.clientY - startY);
  }
  function onPointerUp(): void {
    if (!dragging) return;
    dragging = false;
    if (dragY > 120) void sheets.close();
    dragY = 0;
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!top) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      void sheets.close();
    }
    // Le focus reste dans la feuille
    if (event.key === 'Tab' && panel) {
      const focusable = [
        ...panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if top}
  <div class="sheet-backdrop" role="presentation" onclick={() => sheets.close()}></div>
{/if}
<!-- Chaque feuille reste montée tant qu'elle est dans la pile (une feuille ouverte par-dessus ne fait pas perdre la saisie) ;
     ses props sont figées à l'ouverture, elles restent lisibles même pendant la fermeture. -->
{#each sheets.stack as entry (entry.id)}
  {@const isTop = entry.id === top?.id}
  <div
    class="sheet"
    class:is-dragging={dragging && isTop}
    class:is-under={!isTop}
    role="dialog"
    aria-modal="true"
    aria-labelledby="sheet-title-{entry.id}"
    aria-hidden={isTop ? undefined : 'true'}
    inert={!isTop}
    tabindex="-1"
    bind:this={panels[entry.id]}
    style:transform={dragY && isTop ? `translateY(${dragY}px)` : undefined}
  >
    <div
      class="sheet-handle"
      role="presentation"
      onpointerdown={onPointerDown}
      onpointermove={onPointerMove}
      onpointerup={onPointerUp}
      onpointercancel={onPointerUp}
    >
      <span></span>
    </div>
    <header class="sheet-header">
      <h2 id="sheet-title-{entry.id}">{entry.title}</h2>
      <button class="icon-btn sheet-close" type="button" onclick={() => sheets.close()} aria-label="Fermer">
        <Icon name="close" />
      </button>
    </header>
    <div class="sheet-body">
      <entry.component {...entry.props} />
    </div>
  </div>
{/each}
