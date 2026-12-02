<script lang="ts">
  import type { WidgetColor } from '../domain';

  let {
    percent,
    color = 'teal',
    size = 56,
    label = '',
  }: { percent: number; color?: WidgetColor; size?: number; label?: string } = $props();
  const radius = 15.9155;
</script>

<svg
  class="ring"
  width={size}
  height={size}
  viewBox="0 0 36 36"
  role="img"
  aria-label={label || `${percent} %`}
  style="--ring: var(--c-{color})"
>
  <circle cx="18" cy="18" r={radius} fill="none" class="ring-track" stroke-width="3.5" />
  <circle
    cx="18"
    cy="18"
    r={radius}
    fill="none"
    class="ring-fill"
    stroke-width="3.5"
    stroke-linecap="round"
    stroke-dasharray="{percent} 100"
    transform="rotate(-90 18 18)"
  />
  <text x="18" y="20.5" text-anchor="middle" class="ring-text">{percent}%</text>
</svg>
