<script lang="ts">
  import { onMount, tick } from "svelte"
  import Checkmark from "carbon-icons-svelte/lib/Checkmark.svelte"
  import WarningAltFilled from "carbon-icons-svelte/lib/WarningAltFilled.svelte"
  import type { AddressDraft } from "./connection"

  export let draft: AddressDraft
  export let origins: string[] | undefined

  let introduction: HTMLHeadingElement
  let field: HTMLInputElement
  let message: HTMLDivElement
  let feedback: { loading: true } | "invalid" | "error" | {
    url: URL
    matches: typeof import("../lib/trusted-origin").matchesOrigin
  } | undefined
  $: loading = typeof feedback === "object" && "loading" in feedback

  onMount(() => {
    // Recompute any submitted address locally after a session check interrupted the form.
    if (draft.checked) void check()
    // Replace focus lost with the manual check button. Leave the keyboard closed.
    if (document.activeElement === document.body) {
      introduction.focus({ preventScroll: true })
      introduction.scrollIntoView?.({ block: "nearest" })
    }
  })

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

  const submit = async () => {
    if (loading) return
    draft.checked = true
    await check()
    await tick()
    // Reveal the result on a small screen only in response to a submission.
    if (feedback && !loading && field?.form?.contains(document.activeElement))
      message?.scrollIntoView?.({ block: "nearest" })
  }
</script>

<form novalidate autocomplete="off" on:submit|preventDefault={submit}>
  <h2 tabindex="-1" bind:this={introduction}>Let’s figure out what’s going on.</h2>
  <p id="address-question">What’s the address of the webpage where you added the code?</p>
  <label for="webpage-address">Webpage address</label>
  <input id="webpage-address" bind:this={field} bind:value={draft.value} type="url" dir="ltr"
    autocapitalize="none" spellcheck="false" placeholder="https://www.example.org/"
    aria-invalid={feedback === "invalid"}
    aria-describedby="address-question address-feedback"
    on:input={() => {
      draft.checked = false
      feedback = undefined
    }} />
  <button type="submit" aria-disabled={loading}>Check address</button>
  <div id="address-feedback" bind:this={message} role="status" aria-atomic="true">
    {#if feedback === "invalid"}
      <p class="invalid">Enter a full webpage address starting with https:// or http://, without a username or password.</p>
    {:else if feedback === "error"}
      <p>We couldn’t check this address just now. Please try again.</p>
    {:else if feedback && "loading" in feedback}
      <p>Checking the address…</p>
    {:else if feedback}
      {#if !origins}
        <p>We need the list of allowed domains to check this address.</p>
      {:else if feedback.matches(feedback.url, origins)}
        <p class="allowed"><Checkmark size={20} />This domain has permission to connect.</p>
      {:else}
        <div class="amber">
          <strong><WarningAltFilled size={20} fill="#995200" />Almost there!</strong>
          <p><bdi dir="ltr">{feedback.url.origin}</bdi> doesn’t have permission to connect to this Simple Comment installation yet.</p>
        </div>
      {/if}
    {/if}
  </div>
</form>

<style>
  form { background: #eef6ff; padding: 1.2rem; border-radius: .8rem; }
  h2 { font-size: 1.13rem; line-height: 1.35; margin: 0; }
  p { margin: .85rem 0 0; }
  label, bdi { font-weight: 600; }
  label { display: block; margin: 1rem 0 .35rem; }
  input, button { box-sizing: border-box; border: 1px solid #91b3d4; border-radius: .5rem; background: white; font: inherit; }
  input { width: 100%; color: #233d56; padding: .6rem .7rem; }
  button { margin-top: .75rem; color: #125fae; font-weight: 500; padding: .6rem 1rem; cursor: pointer; }
  button:hover { background: #f5faff; }
  button[aria-disabled="true"] { opacity: .7; cursor: progress; }
  .invalid { color: #972b27; }
  .allowed, .amber strong { display: flex; align-items: flex-start; gap: .5rem; }
  #address-feedback :global(svg) { flex-shrink: 0; margin-top: .13rem; }
  .allowed { color: #164c7d; font-weight: 500; }
  .amber { background: #fff7e2; color: #62400a; padding: 1rem; border-radius: .6rem; margin-top: 1rem; }
  .amber strong { font-size: 1.13rem; }
  .amber p { margin-top: .5rem; }
  @media (max-width: 39rem) {
    button { width: 100%; }
  }
</style>
