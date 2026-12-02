<script lang="ts">
  let {
    id,
    value = $bindable(''),
    required = true,
    autofocus = false,
  }: { id: string; value?: string; required?: boolean; autofocus?: boolean } = $props();

  const PATTERN = '[0-9 ]+([,.][0-9]{0,2})?';
</script>

<div class="input-euro">
  <!-- svelte-ignore a11y_autofocus -->
  <input
    {id}
    class="input"
    type="text"
    inputmode="decimal"
    autocomplete="off"
    enterkeyhint="done"
    placeholder="0,00"
    pattern={PATTERN}
    {required}
    {autofocus}
    bind:value
  />
  <span aria-hidden="true">€</span>
</div>
