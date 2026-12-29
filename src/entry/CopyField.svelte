<script lang="ts">
  import { tick } from "svelte"

  export let label: string
  export let value: string
  export let compact = false

  let field: HTMLTextAreaElement
  // Edits invalidate feedback and any in-flight copy of the previous draft.
  $: feedback = { value, status: "" }

  const copy = async (event: MouseEvent) => {
    const button = event.currentTarget as HTMLButtonElement
    const focused = document.activeElement
    feedback = { value, status: "" }
    const attempt = feedback
    const current = () => button.isConnected && feedback === attempt
    try {
      await navigator.clipboard.writeText(attempt.value)
      if (current()) feedback.status = "copied"
    } catch {
      if (!current()) return
      feedback.status = "manual"
      await tick()
      // Some touch browsers leave focus on the last text field. Respect a
      // deliberate move elsewhere while waiting for clipboard permission.
      if (!current() || (document.activeElement !== focused && document.activeElement !== document.body)) return
      field.focus()
      field.select()
    }
  }
</script>

<div class="copy-field" class:compact>
  <button type="button" class:primary={!compact} on:click={copy}>Copy {label.toLowerCase()}</button>
  <span role="status">
    {#if feedback.status === "copied"}Copied.
    {:else if feedback.status === "manual"}Select the text and copy it using your device’s Copy command.{/if}
  </span>
  {#if feedback.status === "manual"}
    <textarea aria-label={label + " to copy"} readonly bind:this={field} {value}
      rows={Math.min(12, value.split("\n").length + 1)} spellcheck="false"></textarea>
  {/if}
</div>

<style>
  .copy-field {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem 0.85rem;
    margin-block: 0.75rem;
  }
  .compact { font-size: 0.95rem; margin-top: 0.4rem; }
  textarea {
    box-sizing: border-box;
    width: 100%;
    padding: 0.8rem;
    color: #233d56;
    background: #f5faff;
    border: 1px solid #b2cde7;
    border-radius: 0.5rem;
    font: 1rem/1.5 "SimpleComment input", monospace;
    resize: vertical;
    overflow-wrap: anywhere;
    field-sizing: content;
    max-height: 24rem;
  }
  span { color: #145e54; font-size: 0.95rem; }
</style>
