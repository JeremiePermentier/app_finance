/**
 * Sur iPhone, une fois l'appli ajoutée à l'écran d'accueil, iOS annonce parfois une fenêtre plus courte
 * que l'écran : tout ce qui est collé en bas (barre d'onglets, feuilles) s'arrête alors au-dessus du bord.
 * On mesure cet écart et on l'expose en CSS (--screen-gap) pour prolonger la page jusqu'au bord.
 * Partout ailleurs, l'écart reste à 0.
 */
export function fillScreenOnIphone(): void {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!standalone || !/iPhone|iPod/.test(navigator.userAgent)) return;

  const portrait = matchMedia('(orientation: portrait)');
  const update = (): void => {
    const screenHeight = portrait.matches
      ? Math.max(screen.width, screen.height)
      : Math.min(screen.width, screen.height);
    // Garde-fou : un écart plus grand ne viendrait pas de ce défaut (clavier, rotation en cours…)
    const gap = Math.round(screenHeight - window.innerHeight);
    const value = gap > 0 && gap <= 100 ? gap : 0;
    document.documentElement.style.setProperty('--screen-gap', `${value}px`);
  };

  update();
  window.addEventListener('resize', update);
  portrait.addEventListener('change', update);
}
