<script lang="ts">
  import { onMount } from "svelte"

  export let origins: string[]

  let field: HTMLInputElement
  let feedback: { loading: true } | "invalid" | "error" | {
    url: URL
    matches: typeof import("../lib/trusted-origin").matchesOrigin
  } | undefined

  onMount(() => field.focus())

  const check = async () => {
    const value = field.value.trim()
    // Reject incomplete addresses and credentials before URL can repair them.
    let origin: string
    try {
      origin = new URL(value).origin
    } catch {
      feedback = "invalid"
      return
    }
    if (!/^https?:\/\/[^/?#@\\\s]+(?:[/?#]|$)/i.test(value)) {
      feedback = "invalid"
      return
    }
    const attempt = { loading: true } as const
    feedback = attempt
    try {
      // Only address checks need the public suffix data.
      const { parseOrigin, matchesOrigin } = await import("../lib/trusted-origin")
      if (feedback !== attempt) return
      const url = parseOrigin(origin)
      feedback = url ? { url, matches: matchesOrigin } : "invalid"
    } catch {
      if (feedback === attempt) feedback = "error"
    }
  }
</script>

<form novalidate autocomplete="off" on:submit|preventDefault={check}>
  <p id="address-question">What’s the address of the webpage where you added the code?</p>
  <label for="webpage-address">Webpage address</label>
  <input id="webpage-address" bind:this={field} type="url" dir="ltr"
    autocapitalize="none" spellcheck="false" placeholder="https://www.example.org/"
    aria-invalid={feedback === "invalid"}
    aria-describedby="address-question address-feedback"
    on:input={() => feedback = undefined} />
  <button type="submit" disabled={typeof feedback === "object" && "loading" in feedback}>Check address</button>
  <div id="address-feedback" role="status" aria-atomic="true">
    {#if feedback === "invalid"}
      <p class="invalid">Enter a full webpage address starting with https:// or http://, without a username or password.</p>
    {:else if feedback === "error"}
      <p>We couldn’t check this address just now. Please try again.</p>
    {:else if feedback && "loading" in feedback}
      <p>Checking the address…</p>
    {:else if feedback}
      {#if feedback.matches(feedback.url, origins)}
        <p>This domain has permission to connect. We’ll keep listening for your webpage.</p>
      {:else}
        <div class="amber">
          <strong><span aria-hidden="true">🟠</span> Almost there!</strong>
          <p><bdi dir="ltr">{feedback.url.origin}</bdi> doesn’t have permission to connect to this Simple Comment installation yet.</p>
          <p>We’ll keep listening for your webpage.</p>
        </div>
      {/if}
    {/if}
  </div>
</form>

<style>
  p { margin: .85rem 0 0; }
  label, bdi { font-weight: 600; }
  label { display: block; margin: 1rem 0 .35rem; }
  input, button { box-sizing: border-box; border: 1px solid #91b3d4; border-radius: .5rem; background: white; font: inherit; }
  input { width: 100%; color: #233d56; padding: .6rem .7rem; }
  button { margin-top: .75rem; color: #125fae; font-weight: 500; padding: .6rem 1rem; cursor: pointer; }
  button:hover { background: #f5faff; }
  button:disabled { opacity: .7; cursor: progress; }
  .invalid { color: #972b27; }
  .amber { background: #fff7e2; color: #62400a; padding: 1rem; border-radius: .6rem; margin-top: 1rem; }
  .amber strong { font-size: 1.13rem; }
  .amber p { margin-top: .5rem; }
  @media (max-width: 39rem) {
    button { width: 100%; }
  }
</style>
