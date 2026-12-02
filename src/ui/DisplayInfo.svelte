<script lang="ts">
  // Mesures d'affichage, pour diagnostiquer la mise en page sur un appareil réel (zones sûres, hauteur de fenêtre…)
  let rows = $state<Array<[string, string]>>([]);

  function probe(style: string): DOMRect {
    const el = document.createElement('div');
    el.style.cssText = `position:fixed;left:0;width:1px;visibility:hidden;pointer-events:none;${style}`;
    document.body.append(el);
    const rect = el.getBoundingClientRect();
    el.remove();
    return rect;
  }

  function safeAreas(): string {
    const el = document.createElement('div');
    el.style.cssText =
      'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(el);
    const s = getComputedStyle(el);
    const value = `haut ${s.paddingTop} · bas ${s.paddingBottom} · gauche ${s.paddingLeft} · droite ${s.paddingRight}`;
    el.remove();
    return value;
  }

  const px = (n: number | undefined): string => (n === undefined ? '—' : `${Math.round(n * 10) / 10}`);

  function measure(): void {
    const vv = window.visualViewport;
    const bar = document.querySelector('.tabbar')?.getBoundingClientRect();
    const bottom = probe('bottom:0;height:0');
    rows = [
      ['Écran', `${screen.width} × ${screen.height} (×${devicePixelRatio})`],
      ['Fenêtre (inner)', `${innerWidth} × ${innerHeight}`],
      [
        'Document (client)',
        `${document.documentElement.clientWidth} × ${document.documentElement.clientHeight}`,
      ],
      ['Visual viewport', vv ? `${px(vv.width)} × ${px(vv.height)}, décalage ${px(vv.offsetTop)}` : '—'],
      [
        '100vh / svh / lvh / dvh',
        ['100vh', '100svh', '100lvh', '100dvh'].map((h) => px(probe(`top:0;height:${h}`).height)).join(' / '),
      ],
      ['Zones sûres', safeAreas()],
      ['Bas d’un élément fixé en bas', px(bottom.bottom)],
      [
        'Barre d’onglets (haut → bas)',
        bar ? `${px(bar.top)} → ${px(bar.bottom)} (hauteur ${px(bar.height)})` : 'absente',
      ],
      ['Écran d’accueil', (navigator as Navigator & { standalone?: boolean }).standalone ? 'oui' : 'non'],
      [
        'Système',
        navigator.userAgent.match(/(iPhone|iPad|Android)[^;)]*(; [^)]*)?/)?.[0] ?? navigator.platform,
      ],
    ];
  }
</script>

<details class="display-info" ontoggle={(e) => (e.currentTarget as HTMLDetailsElement).open && measure()}>
  <summary>Infos d'affichage</summary>
  <dl>
    {#each rows as [label, value] (label)}
      <dt>{label}</dt>
      <dd>{value}</dd>
    {/each}
  </dl>
  <button type="button" class="btn btn-ghost" onclick={measure}>Mesurer à nouveau</button>
</details>

<style>
  .display-info summary {
    cursor: pointer;
    color: var(--text-muted);
    font-size: 14px;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 12px;
    margin: 12px 0;
    font-size: 13px;
  }
  dt {
    color: var(--text-muted);
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
</style>
