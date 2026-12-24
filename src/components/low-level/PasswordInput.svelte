<script lang="ts">
  import View from "carbon-icons-svelte/lib/View.svelte"
  import ViewOff from "carbon-icons-svelte/lib/ViewOff.svelte"
  import InputField from "./InputField.svelte"

  export let value
  export let togglePassword = true
  let inputProps

  const onClick = e => {
    e.preventDefault()
    togglePassword = !togglePassword
  }

  $: {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { value, type, ...rest } = $$props
    inputProps = rest
  }
</script>

<InputField
  bind:value
  type={togglePassword ? "password" : "text"}
  onIconClick={onClick}
  {...inputProps}
  iconLabel={togglePassword ? "Show password" : "Hide password"}
>
  <svelte:component
    this={togglePassword ? View : ViewOff}
    slot="icon"
    size={32}
  />
</InputField>
