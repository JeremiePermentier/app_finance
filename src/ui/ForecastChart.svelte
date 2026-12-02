<script lang="ts">
  import uPlot from 'uplot';
  import 'uplot/dist/uPlot.min.css';
  import { onDestroy } from 'svelte';
  import { toDisplayDate, type IsoDate } from '../domain';
  import { dayMonth, money } from '../lib/format';
  import { app } from '../lib/store.svelte';

  let { points }: { points: Array<{ date: IsoDate; balance: number }> } = $props();

  let container: HTMLDivElement;
  let chart: uPlot | null = null;
  let width = $state(0);
  const HEIGHT = 140;

  const css = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  function build(): void {
    chart?.destroy();
    chart = null;
    if (width === 0 || points.length === 0) return;
    const hidden = app.hidden;
    void app.theme;

    const xs = points.map((p) => toDisplayDate(p.date).getTime() / 1000);
    const ys = points.map((p) => p.balance / 100);
    const accent = css('--accent');
    const grid = css('--border');
    const muted = css('--text-muted');
    const negative = css('--negative');

    chart = new uPlot(
      {
        width,
        height: HEIGHT,
        padding: [8, 4, 0, 0],
        legend: { show: false },
        cursor: { y: false, points: { size: 8 }, drag: { x: false, y: false } },
        scales: { x: { time: true } },
        axes: [
          {
            stroke: muted,
            grid: { show: false },
            ticks: { show: false },
            size: 24,
            font: '11px system-ui',
            values: (_u, splits) => splits.map((s) => shortDate.format(new Date(s * 1000))),
          },
          {
            stroke: muted,
            grid: { stroke: grid, width: 1 },
            ticks: { show: false },
            size: hidden ? 8 : 52,
            font: '11px system-ui',
            values: (_u, splits) =>
              splits.map((s) => (hidden ? '' : `${Math.round(s).toLocaleString('fr-FR')} €`)),
          },
        ],
        series: [
          {},
          {
            stroke: accent,
            width: 2.5,
            fill: (u) => {
              const gradient = u.ctx.createLinearGradient(0, u.bbox.top, 0, u.bbox.top + u.bbox.height);
              gradient.addColorStop(0, accent + '55');
              gradient.addColorStop(1, accent + '00');
              return gradient;
            },
            points: { show: false },
          },
        ],
        hooks: {
          // Ligne du zéro, en rouge, quand le solde passe en négatif
          draw: [
            (u) => {
              const [min] = [u.scales.y!.min ?? 0];
              if (min >= 0) return;
              const y = Math.round(u.valToPos(0, 'y', true));
              u.ctx.save();
              u.ctx.strokeStyle = negative;
              u.ctx.setLineDash([4, 4]);
              u.ctx.beginPath();
              u.ctx.moveTo(u.bbox.left, y);
              u.ctx.lineTo(u.bbox.left + u.bbox.width, y);
              u.ctx.stroke();
              u.ctx.restore();
            },
          ],
        },
      },
      [xs, ys],
      container,
    );
  }

  $effect(() => {
    void points;
    void width;
    void app.hidden;
    void app.theme;
    build();
  });

  $effect(() => {
    const observer = new ResizeObserver(([entry]) => (width = Math.floor(entry!.contentRect.width)));
    observer.observe(container);
    return () => observer.disconnect();
  });

  onDestroy(() => chart?.destroy());

  const last = $derived(points.at(-1));
  const summary = $derived(
    last && !app.hidden
      ? `Prévision du solde jusqu'au ${dayMonth(last.date)} : ${money(last.balance)} à la fin.`
      : 'Prévision du solde',
  );
</script>

<div class="chart" bind:this={container} role="img" aria-label={summary} style="height: {HEIGHT}px"></div>
