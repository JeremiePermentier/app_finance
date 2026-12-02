/** Mise en page PC (≥ 1024 px) ou mobile. */
class Media {
  desktop = $state(false);
  constructor() {
    const query = matchMedia('(min-width: 1024px)');
    this.desktop = query.matches;
    query.addEventListener('change', (e) => (this.desktop = e.matches));
  }
}
export const media = new Media();
