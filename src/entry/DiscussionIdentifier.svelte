<script lang="ts">
  export let discussionId: string

  let field: HTMLInputElement
  let status = ""
  const copy = async () => {
    const input = field
    const id = discussionId
    try {
      await navigator.clipboard.writeText(id)
      if (field === input && discussionId === id) status = "Identifier copied."
    } catch {
      if (field !== input || discussionId !== id) return
      input.focus()
      input.select()
      status = "Use your browser’s Copy command to copy the selected identifier."
    }
  }

  $: snippet = `<script type="module">
  window.setSimpleCommentDiscussion(${JSON.stringify(discussionId).replace(/</g, "\\u003c")})
<\x2fscript>`
</script>

<div class="identifier">
  <input readonly value={discussionId} aria-label="Discussion identifier" bind:this={field} />
  <button type="button" on:click={copy}>Copy identifier</button>
</div>
{#if status}<p role="status">{status}</p>{/if}
<details>
  <summary>Use this discussion on your website</summary>
  <p>
    The standard embed selects a discussion from the webpage address. To open this
    one instead, paste the embed from <a href="#connect">Connect your website</a>
    and place this module immediately after its script in your page’s HTML.
  </p>
  <pre><code>{snippet}</code></pre>
</details>

<style>
  .identifier {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  input, button {
    padding: 0.55rem 0.75rem;
    border-radius: 0.45rem;
    font: inherit;
    box-sizing: border-box;
    max-width: 100%;
  }
  input {
    flex: 1 1 12rem;
    min-width: 0;
    border: 1px solid #9db8d3;
    color: inherit;
  }
  a, button, summary {
    color: #125fae;
  }
  button {
    border: 1px solid #136ac2;
    background: white;
    cursor: pointer;
  }
  summary {
    cursor: pointer;
    padding-block: 0.6rem;
  }
  details {
    margin-bottom: 0.9rem;
  }
  pre {
    background: #f5faff;
    padding: 0.8rem;
    border-radius: 0.5rem;
    font-size: 0.875rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
