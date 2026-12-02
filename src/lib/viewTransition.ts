/** Change l'écran avec la View Transitions API quand elle existe (sans animation sinon). */
export function withViewTransition(
  update: () => void,
  direction: 'forward' | 'back' | 'none' = 'forward',
): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || reduced || direction === 'none') {
    update();
    return;
  }
  document.documentElement.dataset.navDirection = direction;
  doc.startViewTransition(update);
}
