<script lang="ts">
  import { COLOR_LABELS, WIDGET_COLORS, type WidgetColor } from '../domain';

  let { value = $bindable(), name }: { value: WidgetColor; name: string } = $props();
</script>

<fieldset class="field">
  <legend class="label">Couleur</legend>
  <div class="swatches" role="radiogroup">
    {#each WIDGET_COLORS as color (color)}
      <label class="swatch" style="--swatch: var(--c-{color})" title={COLOR_LABELS[color]}>
        <input type="radio" {name} value={color} bind:group={value} />
        <span class="visually-hidden">{COLOR_LABELS[color]}</span>
      </label>
    {/each}
  </div>
</fieldset>
