<script lang="ts">
  export let labelText = ""
  export let helperText = ""
  export let labelFor = ""
  export let value = ""
  export let status = ""
  export let onInput = undefined
  export let onBlur = undefined
  export let onIconClick = undefined
  export let iconLabel: string | undefined = undefined

  let inputProps
  $: {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { labelText, helperText, value, onInput, onBlur, status, onIconClick, iconLabel, ...rest } = $$props
    inputProps = rest
    const { name, id } = rest
    labelFor = labelFor !== "" ? labelFor : id ?? name
  }
</script>

<div
  class={`input-field ${labelFor}-field`}
  class:is-error={status === "error"}
  class:is-success={status === "success"}
  class:has-icon={$$slots.icon}
>
  {#if labelText}
    <label class="input-label" for={labelFor}>{labelText}</label>
  {/if}
  <div class="input-wrapper">
    <input
      class="input-element"
      {...inputProps}
      bind:value
      on:input={onInput}
      on:blur={onBlur}
      autocomplete="off"
      autocapitalize="off"
      dir="auto"
    />
    {#if $$slots.icon}
      {#if onIconClick}
        <button
          on:click={onIconClick}
          class="icon"
          type="button"
          aria-label={iconLabel}
        >
          <slot name="icon" />
        </button>
      {:else}
        <div class="icon"><slot name="icon" /></div>
      {/if}
    {/if}
  </div>
  {#if helperText?.length > 0}
    <p class="helper-text">{helperText}</p>
  {/if}
</div>
