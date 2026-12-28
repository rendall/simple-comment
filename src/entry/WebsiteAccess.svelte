<script lang="ts">
  import { configuration, type Installation } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let installation: Installation
  export let origin: string | undefined
  export let automatic: boolean

  const { service, project } = installation
  const same = !!service && service === origin
  const compare = async () => {
    if (same) return "same-origin"
    if (!origin?.startsWith("https:") || !service) return "unknown"
    try {
      const { classifySite } = await import("../deployment-pages/installation-assistant/site-classification.js")
      return classifySite(service, origin)
    } catch {
      return "unknown"
    }
  }
  const sites = compare()
</script>

{#if same}
  <p>This page uses the service’s own address. It’s already allowed.</p>
{:else if origin && service}
  <p>If you included <strong>{origin}</strong> when you installed Simple Comment, you can continue.
    Otherwise, check the website list in Netlify.</p>
{:else if origin}
  <p>Check which service receives requests from your website before changing access.</p>
{:else}
  <p>Once you know your website’s address, check that it’s on your service’s list of allowed websites.</p>
{/if}

{#if !same}
  <details>
    <summary>How to allow a website</summary>
    <p>In your comment service’s
      {#if project}
        <a href={"https://app.netlify.com/projects/" + project + "/configuration/env"} target="_blank" rel="noreferrer">Netlify environment variables</a>,
      {:else}
        Netlify project, open <strong>Project configuration → Environment variables</strong> and
      {/if}
      check <code>ALLOW_ORIGIN</code>. Service Home can’t read this setting.</p>
    <p>Only allow websites you control.
      {#if origin}If missing, add <strong>{origin}</strong>{:else}Add the website address up to the first path, such as <bdi>https://blog.example.org</bdi>{/if}.
      Keep existing entries, separate them with commas and redeploy the service.</p>
    {#if origin}<CopyField label="Website address" value={origin} compact />{/if}
  </details>
{/if}
{#if automatic}
  <details>
    <summary>What if first visits are restricted?</summary>
    <p>Check <code>canFirstVisitCreateTopic</code> in <code>src/policy.json</code> and
      the optional <code>TOPIC_CREATION_ALLOWED_PAGES</code> setting in Netlify.
      Browsers sometimes omit the path needed to match a page rule.</p>
    <p>If automatic creation is off or this page doesn’t qualify, prepare the discussion yourself.
      These rules don’t control who can read or post.</p>
  </details>
{/if}
<details>
  <summary>Sign-in and website settings</summary>
  {#await sites then arrangement}
    {#if arrangement === "cross-site"}
      <p>Your website and comment service are on separate sites.
        Check that <code>PARTITIONED_COOKIES=true</code>. Visitors may need to sign in separately here.
        Browser support varies.</p>
    {:else if arrangement === "same-origin" || arrangement === "same-site"}
      <p>Your website and comment service are on the same site. The default sign-in works for this arrangement.
        Keep separate sessions enabled if other sites need them.</p>
    {:else}
      <p>For unrelated sites, including two different Netlify projects, check that
        <code>PARTITIONED_COOKIES=true</code>. Use HTTPS and test in your visitors’ browsers.</p>
    {/if}
  {/await}
  <p>Changing session mode affects all your sites and requires a new signing key.
    Follow the <a href={configuration + "#partitioned-sessions"} target="_blank" rel="noreferrer">session instructions</a>
    before switching. Everyone will need to sign in again.</p>
  <p>
    {#if installation.automatic}
      The widget contacts the service that supplies its script.
    {:else if installation.relative}
      A relative API path uses your website’s address. Check the proxy forwards requests to the right service.
    {:else}
      Check that your widget uses the intended API address{service ? " on " + service : ""}.
    {/if}
    Routing alone doesn’t <a href={configuration + "#allowed-origins-and-new-discussions"} target="_blank" rel="noreferrer">grant access</a>.
  </p>
</details>

<style>
  p { margin: 0.55rem 0; }
  details { font-size: 0.98rem; }
  summary, a { color: #125fae; }
  summary { padding-block: 0.45rem; cursor: pointer; }
  summary:hover { text-decoration: underline; }
</style>
