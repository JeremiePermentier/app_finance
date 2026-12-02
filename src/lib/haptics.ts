/** Petit retour haptique (Android ; ignoré ailleurs). */
export function haptic(pattern: number | number[] = 10): void {
  try {
    if ('vibrate' in navigator && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      navigator.vibrate(pattern);
  } catch {
    /* pas de vibreur */
  }
}
