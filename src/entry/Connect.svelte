<script lang="ts">
  import { onMount, tick } from "svelte"
  import Checkmark from "carbon-icons-svelte/lib/Checkmark.svelte"
  import Copy from "carbon-icons-svelte/lib/Copy.svelte"
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"
  import WebpageAddress from "./WebpageAddress.svelte"
  import { displayAddress, watchConnection, type ConnectionSession, type ConnectionState, type Configuration } from "./connection"

  export let owner: boolean
  export let session: ConnectionSession
  export let embed: string
  export let onAccessLost: () => void

  let state: ConnectionState = { phase: "starting" }
  let config: Configuration = "loading"
  let watch: ReturnType<typeof watchConnection>
  let field: HTMLTextAreaElement
  let result: HTMLDivElement
  const copySuccess = "HTML copied."
  let copied = ""

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(embed)
      copied = copySuccess
    } catch {
      field?.focus()
      field?.select()
      copied = "Use your browser’s Copy command to copy the selected HTML."
    }
  }

  const dismiss = async () => {
    watch.dismiss()
    await tick()
    result?.focus()
  }

  onMount(() => {
    if (!owner) return
    watch = watchConnection(session, async next => {
      const wasChecking = state.phase === "checking" || state.phase === "troubleshooting"
      state = next
      if (next.phase === "found") {
        await tick()
        if (wasChecking) result?.focus()
        result?.scrollIntoView?.({ block: "nearest" })
      }
    }, next => config = next, onAccessLost)
    return watch.stop
  })
</script>

{#if owner}
  <p>This wizard will help you add Simple Comment to a webpage.</p>
{/if}

{#if owner && state.phase === "starting"}
  <p role="status">Checking your installation…</p>
{:else if owner && state.phase === "denied"}
  <p role="alert">Sign in as the owner to check for a new connection.</p>
{:else if owner && state.phase === "error"}
  <p role="alert">We couldn’t check your installation. We’ll keep trying.</p>
  <button type="button" on:click={watch.retry}>Try again</button>
{:else}
  {#if Array.isArray(config)}
    <p>You can add Simple Comment to webpages on {config.length === 1 ? "this domain" : "these domains"}:</p>
    <ul>
      {#each config as origin}
        <li dir="ltr">{origin}</li>
      {/each}
    </ul>
  {:else if config === "error" && state.phase !== "found"}
    <p role="status">We couldn’t load the list of allowed domains.</p>
    <button type="button" on:click={watch.refresh}>Try again</button>
  {/if}

  <div class="setup">
    <div class="instructions">
      <p>Copy this HTML and paste it into your webpage wherever you would like the comments to appear.</p>
      <div class="snippet">
        <textarea bind:this={field} aria-label="Embed HTML" readonly rows="11" value={embed}></textarea>
        <button class="shortcut" type="button" aria-label="Copy embed code" title="Copy HTML" on:click={copy}>
          {#if copied === copySuccess}<Checkmark size={20} />{:else}<Copy size={18} />{/if}
        </button>
      </div>
    </div>
    <figure>
      <figcaption>Publish your webpage and reload it. You should see something like this.</figcaption>
      <img src="/img/empty-discussion.webp" width="1080" height="1166" alt="An empty Simple Comment section with a Your comment box and Login, Signup and Guest tabs." />
    </figure>
  </div>
  <div class="copy">
    <button class="primary" type="button" on:click={copy}><Copy size={18} />Copy HTML</button>
    <span role="status">{copied}</span>
  </div>

  {#if owner}
    <div class="status" class:found={state.phase === "found"}>
      <div class="signal" bind:this={result} role="status" aria-atomic="true" tabindex="-1">
        {#if state.phase === "found"}
          <strong><span class="light"></span>{state.firstConnection ? "You're connected!" : "Found it!"}</strong>
          {#if state.firstConnection}
            <p class="congratulations"><span aria-hidden="true">🎉</span> Congratulations!</p>
            <p>You've connected your first webpage to Simple Comment.</p>
          {/if}
          <bdi>{state.page.title}</bdi>
          <a class="address" href={state.page.url} target="_blank" rel="noopener noreferrer" dir="ltr">{displayAddress(state.page.url)} <Launch size={16}/></a>
          {#if state.firstConnection}
            <p>You now have a comment section of your own.</p>
            <p>Tell everyone!</p>
          {/if}
        {:else if state.phase === "unavailable" || (state.phase === "troubleshooting" && state.unavailable)}
          <strong>We couldn’t check just now.</strong>
          <p>We’ll keep trying.</p>
        {:else if state.phase === "checking"}
          <strong><span class="light"></span>Checking your webpage…</strong>
        {:else}
          <strong><span class="light"></span>Waiting to hear from your webpage…</strong>
        {/if}
      </div>
      {#if state.phase === "found"}
        <div class="actions">
          <a class="primary" href="#home">Done</a>
          <button type="button" on:click={dismiss}>That’s a different webpage</button>
        </div>
      {:else if state.phase === "troubleshooting"}
        {#if config === "disabled"}
          <p role="status">This installation keeps its list of allowed domains private. Check with your administrator that your website has permission to connect.</p>
        {:else if config === "loading"}
          <p role="status">Loading allowed domains…</p>
        {:else}
          <WebpageAddress draft={state.draft} origins={config === "error" ? undefined : config} />
        {/if}
      {:else}
        <button type="button" on:click={watch.confirm} disabled={state.phase === "checking"}>I added the code</button>
      {/if}
    </div>
  {/if}
{/if}

<style>
  p { margin: 0.75rem 0; }
  ul { list-style: none; padding: 0.65rem 1rem; border-inline-start: 3px solid #accef0; background: #f5faff; margin: .75rem 0 1.4rem; }
  li { overflow-wrap: anywhere; font-size: 1rem; }
  li + li { margin-top: 0.18rem; }
  .setup { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); column-gap: 1.75rem; }
  @media (width > 39rem) {
    .instructions, figure { display: grid; grid-row: span 2; grid-template-rows: subgrid; align-items: start; }
  }
  .instructions p, figure { margin: 0; }
  .snippet, img { margin-top: .8rem; }
  .snippet { position: relative; }
  button.shortcut {
    position: absolute;
    top: .25rem;
    right: .25rem;
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    background: transparent;
    border: 0;
  }
  button.shortcut:hover { background: #e3effb; }
  textarea {
    field-sizing: content;
    width: 100%;
    margin: 0;
    box-sizing: border-box;
    display: block;
    padding: .85rem 2.85rem .85rem .85rem;
    color: #233d56;
    background: #f8fbfe;
    border: 1px solid #b2cde7;
    border-radius: .55rem;
    font: .84rem/1.46 "SimpleComment input", monospace;
    min-height: 7rem;
    max-height: 21rem;
    resize: vertical;
    overflow-wrap: anywhere;
  }
  .copy { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem 1rem; margin: 1rem 0 1.5rem; }
  .copy span { color: #315574; font-size: .96rem; }
  button, .primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: .5rem;
    background: white;
    color: #125fae;
    padding: .6rem 1rem;
    border: 1px solid #91b3d4;
    border-radius: .5rem;
    font: inherit;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
  }
  button:hover { background: #f5faff; }
  button:disabled { opacity: .7; cursor: progress; }
  .primary { color: white; background: #136ac2; border-color: #136ac2; }
  .primary:hover { background: #0e559d; }
  img { display: block; margin-inline: auto; width: 100%; max-width: 17rem; height: auto; box-sizing: border-box; border: 1px solid #ccdeed; border-radius: .65rem; padding: .7rem; }
  figcaption { font-size: .96rem; color: #315574; }
  .status { display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; }
  .status button, .status .primary { justify-self: start; }
  .signal { padding: 1.1rem 1.2rem; background: #fff9eb; border-radius: .8rem; }
  strong { display: flex; align-items: baseline; gap: .66rem; font-size: 1.13rem; line-height: 1.35; }
  .light { flex: 0 0 .72rem; width: .72rem; height: .72rem; background: #efb329; box-shadow: 0 0 0 4px #fbeac4; border-radius: 50%; }
  .found .signal { background: #ebf8f2; }
  .found strong { color: #106443; font-size: 1.35rem; }
  .found .light { background: #178456; box-shadow: 0 0 0 4px #ccebdc; }
  .status p { margin: .4rem 0 0; }
  .status .congratulations { margin-top: .9rem; font-weight: 700; }
  .actions { display: flex; flex-wrap: wrap; gap: .75rem; }
  bdi { display:block; font-weight: 500; margin: .7rem 0 .2rem; }
  .address { color: #115c9f; text-underline-offset: .15em; font-size: .96rem; }
  @media (max-width: 39rem) {
    .setup { grid-template-columns: minmax(0, 1fr); gap: 1.35rem; }
    img { max-width: 13.5rem; }
    .copy { row-gap: .25rem; margin-bottom: .5rem; }
    .copy span { min-height: 1.5rem; }
    .status button, .primary { display:flex; width: 100%; box-sizing: border-box; }
  }
</style>
