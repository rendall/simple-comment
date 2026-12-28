<script lang="ts">
  import { tick } from "svelte"
  import CheckmarkFilled from "carbon-icons-svelte/lib/CheckmarkFilled.svelte"
  import Information from "carbon-icons-svelte/lib/Information.svelte"
  import type { Installation, WebsiteStatus } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let installation: Installation
  export let origin: string | undefined
  export let access: WebsiteStatus
  export let checkAccess: () => Promise<void>
  export let pending: boolean

  const { project, canCheckAccess, temporary } = installation
  let status: HTMLDivElement
  let showSetup = false
  const retry = async () => {
    await checkAccess()
    await tick()
    if (status?.isConnected && document.activeElement === document.body) status.focus()
  }
</script>

<div class="access">
  <div class="status" class:allowed={access === "allowed"} class:unlisted={access === "unlisted"}
    role="status" tabindex="-1" bind:this={status}>
    {#if access === "allowed"}
      <CheckmarkFilled size={18} /> Domain recognized
    {:else if access === "checking"}
      Checking website access…
    {:else if access === "unlisted"}
      <Information size={19} /> This website isn’t on your allowed list
    {:else if !origin}
      You can prepare a discussion now and check website access later.
    {:else if !canCheckAccess}
      <Information size={18} /> Check where your website sends comments before changing access.
    {:else}
      <Information size={18} /> We couldn’t check website access.
    {/if}
  </div>
  {#if access === "unlisted" || access === "unknown"}
    {#if access === "unlisted"}
      <p>Visitors can’t comment here until you give this website access.
        Only do this if you control the site and the code it runs.</p>
    {:else if origin && canCheckAccess}
      <p>You can keep going and check your settings manually.</p>
    {/if}
    <details bind:open={showSetup}>
      <summary>{access === "unlisted" ? "I manage this site. Show steps" : "How to check website access"}</summary>
      {#if temporary}
        <p>This check applies to the preview. Only edit a separate preview value.
          Leave production and shared values unchanged.</p>
      {/if}
      {#if access === "unknown"}
        <p>Only allow websites you control. The service’s own address is always allowed.
          An existing wildcard rule may also cover your website.</p>
      {/if}
      <ol>
        {#if origin}
          <li>
            {access === "unlisted" ? "Copy this address as shown." : "Use this part of your webpage address."}
            <strong class="origin" dir="ltr">{origin}</strong>
            <CopyField label="Website address" value={origin} compact />
          </li>
        {/if}
        <li>
          {#if project}
            Open <a href={"https://app.netlify.com/projects/" + project + "/configuration/env"} target="_blank" rel="noreferrer">Netlify environment variables</a>
            for <strong>{project}</strong>.
          {:else}
            Open your comment service in <a href="https://app.netlify.com/" target="_blank" rel="noreferrer">Netlify</a>.
            Choose <strong>Project configuration → Environment variables</strong>.
          {/if}
          Find <code>ALLOW_ORIGIN</code>.
        </li>
        <li>
          {#if access === "unlisted"}
            If the value is empty, paste the address. Otherwise, keep the existing entries,
            add a comma at the end and paste the address after it.
          {:else}
            Check for {origin ? "the address above" : "your website address, such as https://blog.example.org"}.
            If needed, add it to the list. Keep the existing entries and separate them with commas.
          {/if}
        </li>
        <li>
          {#if temporary}
            If you make changes, redeploy only the preview and check access on the updated preview.
          {:else if access === "unlisted"}
            Save and redeploy your comment service, then come back here to check again.
          {:else}
            Redeploy your comment service if you make changes.
          {/if}
        </li>
      </ol>
    </details>
    {#if access === "unlisted" && !showSetup}
      <p class="hint">Just trying an example? Skip setup and continue below.</p>
    {:else if origin && canCheckAccess}
      <button type="button" disabled={pending} on:click={retry}>Check again</button>
    {/if}
  {/if}
</div>

<style>
  .access { flex: 1 0 100%; min-width: 0; font-size: 0.96rem; }
  .status { display: flex; align-items: center; gap: 0.42rem; color: #355672; }
  .status :global(svg) { flex-shrink: 0; }
  .status:focus { outline-offset: 3px; }
  .allowed { color: #116451; font-weight: 600; }
  .unlisted { color: #774409; font-weight: 650; font-size: 1.08rem; margin-top: 0.35rem; }
  p { margin: 0.35rem 0; }
  .hint { margin-top: 0; font-size: 0.93rem; color: #515967; }
  .origin { display: block; margin-top: 0.3rem; }
  summary, a { color: #125fae; }
  summary { cursor: pointer; padding: 0.6rem 0; font-weight: 600; }
  ol { padding-left: 1.45rem; margin: 0 0 0.6rem; }
  li { margin: 0.48rem 0; padding-left: 0.25rem; }
  button { cursor: pointer; font: inherit; padding: 0.55rem 0.85rem; border: 1px solid #9abfde; border-radius: 0.55rem; background: white; color: #125fae; }
  button:hover { background: #eef7ff; }
</style>
