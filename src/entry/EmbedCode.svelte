<script lang="ts">
  import { configuration, embedParts, type Installation } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let installation: Installation
  export let selection: string | undefined = undefined
  export let shortcut = false

  let preview = false
  $: parts = embedParts(installation.assets, selection)
</script>

{#if installation.temporary}
  <p class="preview">
    <strong>Test installation.</strong> This code uses a temporary version of Simple Comment.
    For your live site, copy the code from your permanent service address.
  </p>
  {#if !preview}
    <button type="button" on:click={() => preview = true}>Get test code</button>
  {/if}
{/if}
{#if installation.assets && (!installation.temporary || preview)}
  {#if !shortcut}
    {#if selection}
      <p>Put the stylesheet in <code>&lt;head&gt;</code>, the <code>&lt;div&gt;</code> where you want comments
        and both scripts after it, together in the order shown.</p>
      <p>The extra script opens <bdi>{selection}</bdi> on every page that uses this code.
      Keep it out of a shared template unless you want one conversation across all those pages.</p>
    {:else}
      <p>Use this once in your page or template. Put the stylesheet in <code>&lt;head&gt;</code>,
        the <code>&lt;div&gt;</code> where you want comments and the script after it.</p>
    {/if}
  {/if}

  {#key selection}
    <CopyField label="Embed HTML" value={parts.map(part => part.html).join("\n\n")} />
    {#if !shortcut}
      <details class="pieces">
        <summary>Copy one piece at a time</summary>
        <ol>
          {#each parts as part}
            <li>
              <strong>{part.label}</strong> · {part.where}
              <CopyField label={part.label} value={part.html} compact />
            </li>
          {/each}
        </ol>
      </details>
      <details class="pieces">
        <summary>Already have comments on this page?</summary>
        <p>Keep one copy of each element. Check the addresses in your stylesheet and widget script against this code.</p>
        <p>Look for <code>setSimpleCommentDiscussion</code> or a discussion identifier in your options.
          {#if selection}
            Replace the old selection with the last script above, immediately after the widget script.
          {:else}
            Remove the old selection to use the page path. Keep your other options.
          {/if}
        </p>
      </details>
    {/if}
  {/key}
{:else}
  {#if !installation.temporary}
    <p>Open Service Home at its permanent HTTPS address to get the embed.
      {#if installation.relative}
        Your relative API path sends requests to the website that publishes the page.
        Check that your website forwards those requests to this service.
      {:else}
        For separate hosts, use the public widget files and build with the full API address.
      {/if}
    </p>
  {/if}
  <p><a href={configuration} target="_blank" rel="noreferrer">Check your API address</a></p>
{/if}

<style>
  p { margin: 0.55rem 0; }
  a, summary { color: #125fae; }
  summary { padding: 0.5rem 0; cursor: pointer; }
  summary:hover { text-decoration: underline; }
  .pieces { font-size: 0.98rem; }
  .pieces:first-of-type { margin-top: 0.6rem; }
  ol { padding-left: 1.5rem; margin-block: 0.5rem; }
  li { margin-bottom: 0.9rem; }
  .preview { font-size: 0.95rem; color: #664a19; }
  button { font: inherit; background: white; color: #125fae; border: 1px solid #9abfde; padding: 0.6rem 0.8rem; cursor: pointer; border-radius: 0.5rem; }
</style>
