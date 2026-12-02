<script lang="ts">
  import { firstOfMonthPlus, simulate, duration } from '../domain';
  import { monthYear, money } from '../lib/format';
  import { app } from '../lib/store.svelte';

  let {
    remainingCents,
    rate,
    start,
    min,
    max,
    step,
    title,
    label,
    dateLabel,
    capacityCents = 0,
  }: {
    remainingCents: number;
    rate: number;
    start: number;
    min: number;
    max: number;
    step: number;
    title: string;
    label: string;
    dateLabel: string;
    capacityCents?: number;
  } = $props();

  let monthly = $state(start);
  const result = $derived(simulate(remainingCents, rate, monthly));
  const id = `sim-${Math.random().toString(36).slice(2, 8)}`;
</script>

<section class="card simulator" aria-labelledby="{id}-title">
  <h2 class="kicker" id="{id}-title">{title}</h2>
  <label class="label" for={id}>{label}</label>
  <output class="simulator-amount" for={id}>{app.hidden ? '•••• €' : money(monthly, { round: true })}</output>
  <input
    type="range"
    class="range"
    {id}
    {min}
    {max}
    {step}
    bind:value={monthly}
    aria-valuetext={money(monthly, { round: true }) + ' par mois'}
  />
  <dl class="simulator-result" aria-live="polite">
    <div>
      <dt>Durée</dt>
      <dd>{result ? duration(result.months) : 'Jamais'}</dd>
    </div>
    <div>
      <dt>{dateLabel}</dt>
      <dd>{result ? monthYear(firstOfMonthPlus(app.today, result.months)) : 'ne couvre pas les intérêts'}</dd>
    </div>
    {#if rate > 0}
      <div>
        <dt>Intérêts</dt>
        <dd>
          {result ? (app.hidden ? '•••• €' : money(Math.round(result.interest), { round: true })) : '—'}
        </dd>
      </div>
    {/if}
  </dl>
  {#if capacityCents > 0}
    <p class="help">
      Ta capacité (revenus − charges fixes) : {app.hidden
        ? '•••• €'
        : money(capacityCents, { round: true })}/mois.
    </p>
  {/if}
</section>
