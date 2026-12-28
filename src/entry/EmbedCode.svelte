<script lang="ts">
  import { configuration, embedParts, type Installation } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let installation: Installation
  export let selection: string | undefined = undefined
  export let shortcut = false
  export let updating = false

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
  {#if !shortcut && selection}
    <p>The extra script opens <bdi>{selection}</bdi> on every page that uses this code.
      Only use it in a shared template if every article should share the same comments.</p>
  {/if}

  {#key selection}
    <CopyField label="Embed HTML" value={parts.map(part => part.html).join("\n\n")} />
    {#if !shortcut}
      {#if updating}
        <details>
          <summary>How do I update the existing code?</summary>
          {@render replaceSelection()}
        </details>
      {/if}
      <details>
        <summary>Where do I put this code?</summary>
        <p>Open your webpage in your website editor. Use a place that accepts HTML and scripts.
          Put the stylesheet in <code>&lt;head&gt;</code>, the <code>&lt;div&gt;</code> where you want comments
          and {selection ? "both scripts" : "the script"} after it, in the order shown. Publish your changes.</p>
        {#if !updating}
          <details>
            <summary>Already have comments on this page?</summary>
            {@render replaceSelection()}
          </details>
        {/if}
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
      </details>
      <details>
        <summary>I’m using a website template</summary>
        {#if selection}
          <p>Use this code in your template only if all those pages should share one conversation.
            For separate discussions, leave out the last script that selects <bdi>{selection}</bdi>.</p>
        {:else}
          <p>Add the code once to your article template. Each page’s path opens its own discussion.
            If first visits can start discussions, you don’t need to set up individual articles.</p>
        {/if}
      </details>
    {/if}
  {/key}
{:else if !installation.temporary}
  <p>Open Service Home at its permanent HTTPS address to get the embed.
    {#if installation.relative}
      Your relative API path sends requests to the website that publishes the page.
      Check that your website forwards those requests to this service.
    {:else}
      For separate hosts, use the public widget files and build with the full API address.
    {/if}
  </p>
  <p><a href={configuration} target="_blank" rel="noreferrer">Check your API address</a></p>
{/if}

{#snippet replaceSelection()}
  <p>Keep one copy of each element. Check the addresses in your stylesheet and widget script against this code.</p>
  <p>Look for <code>setSimpleCommentDiscussion</code> or a discussion identifier in your options.
    {#if selection}
      Replace the old selection with the last script above, immediately after the widget script.
    {:else}
      Remove the old selection to use the page path. Keep your other options.
    {/if}
  </p>
{/snippet}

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
