<script lang="ts">
  let { income = $bindable(), onchange }: { income: boolean; onchange?: () => void } = $props();
</script>

<div class="segmented" role="radiogroup" aria-label="Sens">
  <label class:is-active={!income}>
    <input
      type="radio"
      name="direction"
      checked={!income}
      onchange={() => ((income = false), onchange?.())}
    />
    Dépense
  </label>
  <label class:is-active={income}>
    <input type="radio" name="direction" checked={income} onchange={() => ((income = true), onchange?.())} />
    Revenu
  </label>
</div>
