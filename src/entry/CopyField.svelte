<script lang="ts">
  import { tick } from "svelte"

  export let label: string
  export let value: string
  export let compact = false

  let field: HTMLTextAreaElement
  let status = ""
  let open = false
  const copy = async () => {
    const input = field
    const text = value
    const current = () => input.isConnected && input === field && text === value
    try {
      await navigator.clipboard.writeText(text)
      if (current()) status = label + " copied."
    } catch {
      if (!current()) return
      open = true
      await tick()
      if (!current()) return
      input.focus()
      input.select()
      status = "Use your browser’s Copy command to copy the selected " +
        (label === "Website address" ? "address." : "HTML.")
    }
  }
</script>

<div class="copy-field" class:compact>
  <button type="button" on:click={copy}>Copy {label === "Embed HTML" ? "embed HTML" : label.toLowerCase()}</button>
  <details bind:open hidden={label === "Website address" && !open}>
    <summary>{open ? "Hide" : "Show"} {label === "Website address" ? "address" : "HTML"}</summary>
    <textarea aria-label={label} readonly bind:this={field} {value}
      rows={Math.min(12, value.split("\n").length + 1)} spellcheck="false"></textarea>
  </details>
  {#if status}<span role="status">{status}</span>{/if}
</div>

<style>
  .copy-field { display: flow-root; margin-top: 0.75rem; }
  button, summary {
    cursor: pointer;
    font: inherit;
    line-height: 1.4;
    padding: 0.6rem 0.9rem;
  }
  button {
    float: left;
    border-radius: 0.55rem;
    color: white;
    background: #136ac2;
    border: 1px solid #136ac2;
    margin-right: 0.8rem;
  }
  button:hover { background: #0e559f; }
  summary { color: #125fae; font-size: 0.95rem; padding-inline: 0; width: fit-content; overflow: hidden; }
  summary:hover { text-decoration: underline; }
  .compact { font-size: 0.95rem; margin-top: 0.4rem; }
  .compact button { color: #125fae; border-color: #9abfde; background: white; }
  .compact button:hover { background: #f2f8ff; }
  textarea {
    display: block;
    clear: both;
    box-sizing: border-box;
    width: 100%;
    margin-block: 0.7rem;
    padding: 0.8rem;
    color: #233d56;
    background: #f5faff;
    border: 1px solid #b2cde7;
    border-radius: 0.5rem;
    font: 0.9rem/1.5 "SimpleComment input", monospace;
    resize: vertical;
    overflow-wrap: anywhere;
    field-sizing: content;
    max-height: 24rem;
  }
  span { display: block; clear: both; padding-top: 0.45rem; color: #145e54; font-size: 0.95rem; }
</style>
