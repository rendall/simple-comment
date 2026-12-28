<script lang="ts">
  import { tick } from "svelte"
  import CheckmarkFilled from "carbon-icons-svelte/lib/CheckmarkFilled.svelte"
  import Information from "carbon-icons-svelte/lib/Information.svelte"
  import WarningAlt from "carbon-icons-svelte/lib/WarningAlt.svelte"
  import type { Installation, WebsiteStatus } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let installation: Installation
  export let origin: string | undefined
  export let access: WebsiteStatus
  export let checkAccess: () => Promise<void>
  export let pending: boolean

  const { project, canCheckAccess, temporary } = installation
  let status: HTMLDivElement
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
      <CheckmarkFilled size={18} /> Website allowed{temporary ? " on this preview" : ""}
    {:else if access === "checking"}
      Checking website access…
    {:else if access === "unlisted"}
      <WarningAlt size={19} /> Allow this website
    {:else if !origin}
      You can prepare a discussion now and check website access later.
    {:else if !canCheckAccess}
      <Information size={18} /> Check where your website sends comments before changing access.
    {:else}
      <Information size={18} /> We couldn’t check website access.
    {/if}
  </div>
  {#if access === "unlisted" || access === "unknown"}
    {#if origin && canCheckAccess && access === "unknown"}
      <p>You can keep going and check your settings manually.</p>
    {/if}
    <details open={access === "unlisted"}>
      <summary>{access === "unlisted" ? "Set up access in Netlify" : "How to check website access"}</summary>
      {#if temporary}
        <p>This check applies to the preview. Leave your production settings unchanged.</p>
      {/if}
      {#if access === "unknown"}
        <p>The service’s own address is always allowed. An existing wildcard rule may also cover your website.</p>
      {/if}
      <ol>
        <li>
          {#if project}
            Open <a href={"https://app.netlify.com/projects/" + project + "/configuration/env"} target="_blank" rel="noreferrer">Netlify environment variables</a>
            for your comment service.
          {:else}
            Open your comment service in <a href="https://app.netlify.com/" target="_blank" rel="noreferrer">Netlify</a>.
            Choose <strong>Project configuration → Environment variables</strong>.
          {/if}
        </li>
        <li>
          {#if origin}
            {#if access === "unlisted"}
              Add <strong>{origin}</strong> to <code>ALLOW_ORIGIN</code>.
            {:else}
              Check <code>ALLOW_ORIGIN</code> and add <strong>{origin}</strong> if needed.
            {/if}
          {:else}
            Check <code>ALLOW_ORIGIN</code> for your website address, such as <bdi>https://blog.example.org</bdi>.
          {/if}
          Keep existing entries and separate them with commas. Only allow websites you control.
          {#if origin}<CopyField label="Website address" value={origin} compact />{/if}
        </li>
        <li>{access === "unlisted" ? "Save and redeploy your comment service." : "Redeploy your comment service if you make changes."}</li>
      </ol>
    </details>
    {#if origin && canCheckAccess}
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
  summary, a { color: #125fae; }
  summary { cursor: pointer; padding: 0.5rem 0; }
  ol { padding-left: 1.45rem; margin: 0 0 0.6rem; }
  li { margin: 0.48rem 0; padding-left: 0.25rem; }
  button { cursor: pointer; font: inherit; padding: 0.55rem 0.85rem; border: 1px solid #9abfde; border-radius: 0.55rem; background: white; color: #125fae; }
  button:hover { background: #eef7ff; }
</style>
