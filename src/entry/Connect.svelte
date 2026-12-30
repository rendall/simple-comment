<script lang="ts">
  import { onMount, tick } from "svelte"
  import Copy from "carbon-icons-svelte/lib/Copy.svelte"
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"
  import WebpageAddress from "./WebpageAddress.svelte"
  import { displayAddress, watchConnection, type ConnectionSession, type ConnectionState } from "./connection"

  export let owner: boolean
  export let session: ConnectionSession
  export let embed: string
  export let onAccessLost: () => void

  let state: ConnectionState = { phase: "starting" }
  let watch: ReturnType<typeof watchConnection>
  let field: HTMLTextAreaElement
  let result: HTMLDivElement
  let copied = ""

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(embed)
      copied = "HTML copied."
    } catch {
      field?.focus()
      field?.select()
      copied = "Use your browser’s Copy command to copy the selected HTML."
    }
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
    }, onAccessLost)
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
  {#if "origins" in state}
    <p>You can add Simple Comment to webpages on {state.origins.length === 1 ? "this domain" : "these domains"}:</p>
    <ul>
      {#each state.origins as origin}
        <li dir="ltr">{origin}</li>
      {/each}
    </ul>
  {/if}

  <p>Copy this HTML and paste it into your webpage wherever you would like the comments to appear.</p>
  <textarea bind:this={field} aria-label="Embed HTML" readonly rows="6" value={embed}></textarea>
  <div class="copy">
    <button class="primary" type="button" on:click={copy}><Copy size={18} />Copy HTML</button>
    <span role="status">{copied}</span>
  </div>

  <p>Publish your webpage and reload it. You should see something like this.</p>
  <div class="example">
    <img src="/img/empty-discussion.webp" width="1080" height="1166" alt="An empty Simple Comment section with a Your comment box and Login, Signup and Guest tabs." />
    {#if owner}
      <div class="status" class:found={state.phase === "found"} class:missing={state.phase === "troubleshooting"}>
        <div bind:this={result} role="status" aria-atomic="true" tabindex="-1">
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
          {:else if state.phase === "troubleshooting"}
            <strong>We haven’t heard from your website yet.</strong>
            <p>Let’s figure out what’s going on.</p>
          {:else if state.phase === "unavailable"}
            <strong>We couldn’t check just now.</strong>
            <p>We’ll keep trying.</p>
          {:else if state.phase === "checking"}
            <strong><span class="light"></span>Checking your webpage…</strong>
          {:else}
            <strong><span class="light"></span>Waiting to hear from your webpage…</strong>
          {/if}
        </div>
        {#if state.phase === "found"}
          <a class="primary" href="#home">Done</a>
        {:else if state.phase === "troubleshooting"}
          <WebpageAddress origins={state.origins} />
          {#if state.unavailable}
            <p role="status">We couldn’t check just now. We’ll keep trying.</p>
          {/if}
        {:else}
          <button type="button" on:click={watch.confirm} disabled={state.phase === "checking"}>I added the code</button>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  p { margin: 0.75rem 0; }
  ul { list-style: none; padding: 0.65rem 1rem; border-inline-start: 3px solid #accef0; background: #f5faff; margin: .75rem 0 1.4rem; }
  li { overflow-wrap: anywhere; font-size: 1rem; }
  li + li { margin-top: 0.18rem; }
  textarea {
    field-sizing: content;
    width: 100%;
    box-sizing: border-box;
    display: block;
    padding: .9rem 1rem;
    color: #233d56;
    background: #f8fbfe;
    border: 1px solid #b2cde7;
    border-radius: .55rem;
    font: .9rem/1.48 "SimpleComment input", monospace;
    min-height: 7rem;
    max-height: 21rem;
    resize: vertical;
    overflow-wrap: anywhere;
  }
  .copy { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem 1rem; margin: .85rem 0 1.5rem; }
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
  .example { display: grid; grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr); gap: 1.1rem; align-items: center; }
  img { width: 100%; max-width: 17rem; height: auto; box-sizing: border-box; border: 1px solid #ccdeed; border-radius: .65rem; padding: .7rem; }
  .status { padding: 1.2rem; background: #fff9eb; border-radius: .8rem; overflow-wrap: anywhere; }
  strong { display: flex; align-items: baseline; gap: .66rem; font-size: 1.13rem; line-height: 1.35; }
  .light { flex: 0 0 .72rem; width: .72rem; height: .72rem; background: #efb329; box-shadow: 0 0 0 4px #fbeac4; border-radius: 50%; }
  .found { background: #ebf8f2; }
  .found strong { color: #106443; font-size: 1.35rem; }
  .found .light { background: #178456; box-shadow: 0 0 0 4px #ccebdc; }
  .missing { background: #eef6ff; }
  .status p { margin: .4rem 0 0; }
  .status .congratulations { margin-top: .9rem; font-weight: 700; }
  bdi { display:block; font-weight: 500; margin: .7rem 0 .2rem; }
  .address { color: #115c9f; text-underline-offset: .15em; font-size: .96rem; }
  .status button, .status .primary { margin-top: 1rem; }
  @media (max-width: 39rem) {
    .example { grid-template-columns: minmax(0, 1fr); }
    img { justify-self: center; max-width: 13.5rem; }
    .status button, .primary { display:flex; width: 100%; box-sizing: border-box; }
  }
</style>
