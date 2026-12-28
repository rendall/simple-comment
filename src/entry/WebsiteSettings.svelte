<script lang="ts">
  import { configuration, type Installation } from "./connection"

  export let installation: Installation
  export let origin: string | undefined
  export let automatic: boolean

  const { service } = installation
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
  let open = false
</script>

<details bind:open>
  <summary>{automatic ? "First visits and sign-in settings" : "Sign-in and website settings"}</summary>
  {#if open}
    {#if automatic}
      <strong>What if first visits are restricted?</strong>
      <p>Check <code>canFirstVisitCreateTopic</code> in <code>src/policy.json</code> and
        the optional <code>TOPIC_CREATION_ALLOWED_PAGES</code> setting in Netlify.
        Browsers sometimes omit the path needed to match a page rule.</p>
      <p>If automatic creation is off or this page doesn’t qualify, prepare the discussion yourself.
        These rules don’t control who can read or post.</p>
    {/if}
    <strong>Signing in on your website</strong>
    {#await compare() then arrangement}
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
  {/if}
</details>

<style>
  p { margin: 0.55rem 0; }
  details { font-size: 0.98rem; }
  summary, a { color: #125fae; }
  summary { padding-block: 0.45rem; cursor: pointer; }
  summary:hover { text-decoration: underline; }
</style>
