<script lang="ts">
  import CheckmarkFilled from "carbon-icons-svelte/lib/CheckmarkFilled.svelte"
  import { configuration, type Installation, type Webpage, type WebsiteStatus } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let installation: Installation
  export let page: Webpage
  export let access: WebsiteStatus
  export let checkAccess: () => Promise<void>
  export let send: (event: string) => void
  export let standalone = false

  const { project, canCheckAccess, temporary } = installation
</script>

<div class="panel" class:allowed={access === "allowed"} class:unlisted={access === "unlisted"}>
  {#if access === "unlisted"}
    <h3>This website isn’t on your allowed list</h3>
  {/if}
  <bdi dir="ltr">{page.address}</bdi>
  <div role="status">
    {#if access === "allowed"}
      <strong><CheckmarkFilled size={18} /> Domain recognized</strong>
    {:else if access === "checking"}
      Checking website access…
    {:else if access === "unknown"}
      We couldn’t check website access. You can keep going and check your settings manually.
    {:else}
      Visitors can’t comment here until you give this website access. Only do this if you control the site and the code it runs.
    {/if}
  </div>
  {#if access === "unlisted"}
    <details>
      <summary>I manage this site. Show steps</summary>
      {#if temporary}
        <p>This check applies to the preview. Only edit a separate preview value.
          Leave production and shared values unchanged.</p>
      {/if}
      <ol>
        <li>Copy this website address. <bdi dir="ltr">{page.origin}</bdi>
          <CopyField label="Website address" value={page.origin} compact />
        </li>
        <li>
          {#if project}
            Open <a href={"https://app.netlify.com/projects/" + project + "/configuration/env"} target="_blank" rel="noreferrer">Netlify environment variables</a>
            for <strong>{project}</strong>. Find <code>ALLOW_ORIGIN</code>.
          {:else}
            Open your comment service in <a href="https://app.netlify.com/" target="_blank" rel="noreferrer">Netlify</a>.
            Choose <strong>Project configuration → Environment variables</strong> and find <code>ALLOW_ORIGIN</code>.
          {/if}
        </li>
        <li>If it’s empty, paste the address. Otherwise, add a comma after the last entry and paste the address. Keep the other entries.</li>
        <li>
          {#if temporary}
            If you make changes, redeploy only the preview and check access on the updated preview.
          {:else}
            Save and redeploy your comment service. Then come back here.
          {/if}
        </li>
      </ol>
    </details>
  {:else if access === "unknown" && !canCheckAccess}
    <p>Check where your website sends comments before changing access.</p>
  {/if}
  {#if access === "unlisted" || access === "unknown" || standalone}
    <div class="row">
      {#if canCheckAccess}
        <button type="button" disabled={access === "checking"} on:click={checkAccess}>Check again</button>
      {/if}
      <button type="button" class="link" on:click={() => send("CHANGE")}>Change webpage</button>
    </div>
    <div class="row">
      <a href={configuration + "#allowed-origins-and-new-discussions"} target="_blank" rel="noreferrer">How to check website access</a>
      <button type="button" class="link" on:click={() => send("REPORT")}>Get help on GitHub</button>
    </div>
  {/if}
</div>

<style>
  .allowed { background: #effaf6; }
  .allowed strong { display: flex; align-items: center; gap: 0.4rem; color: #116451; font-size: 0.98rem; }
  .unlisted { background: #fff7e6; }
  .unlisted h3 { margin: 0 0 0.5rem; color: #744605; }
  bdi { display: block; font-weight: 600; margin-bottom: 0.35rem; }
  ol { padding-left: 1.45rem; margin: 0 0 0.6rem; }
  li { margin: 0.48rem 0; padding-left: 0.25rem; }
  .row { font-size: 0.96rem; }
</style>
