<script lang="ts">
  import { onMount } from "svelte"
  import { version } from "../../package.json"
  import { version as marker } from "../../releases/latest.json"
  import {
    dismiss,
    dismissed,
    installedRelease,
    isNewer,
    latestRelease,
    type Release,
  } from "./release-updates"

  export let canCheck = false
  export let section = ""

  const installed = installedRelease(version, marker)
  const guide =
    "https://github.com/rendall/simple-comment/blob/master/docs/MAINTENANCE.md#update-your-installation"
  const failed = "Couldn’t check for updates. Please try again later."
  // A session recheck can remount the controls even with storage disabled.
  const hiddenHere = new Set<string>()
  let mounted = false
  let active: AbortController | undefined
  let feedbackSection: string | undefined
  let notice: Release | undefined
  let message = ""
  let button: HTMLButtonElement

  const clear = () => {
    active?.abort()
    active = undefined
    feedbackSection = undefined
    notice = undefined
    message = ""
  }

  const check = async (manual: boolean) => {
    clear()
    const request = new AbortController()
    active = request
    if (manual) {
      feedbackSection = section
      message = "Checking for updates…"
    }
    const timeout = setTimeout(() => request.abort(), 5000)
    try {
      const latest = await latestRelease(manual, request.signal)
      if (active !== request) return
      if (request.signal.aborted) {
        if (manual) message = failed
      } else if (latest && installed && isNewer(latest, installed)) {
        if (manual || (!hiddenHere.has(latest.series) && !dismissed(latest)))
          notice = latest
        message = ""
      } else if (manual) {
        if (!latest || !installed) {
          const status = latest
            ? `The latest stable release is ${latest.version}.`
            : "No stable release has been published yet."
          message = installed
            ? status
            : `${status} This check can’t compare development builds.`
        } else if (installed.version === latest.version)
          message = "Your version matches the latest stable release."
        else
          message = `Your version is ahead of the published version ${latest.version}.`
      }
    } catch {
      if (active === request && manual) message = failed
    } finally {
      clearTimeout(timeout)
      if (active === request) active = undefined
    }
  }

  const hide = () => {
    if (!notice) return
    hiddenHere.add(notice.series)
    feedbackSection = section
    message = dismiss(notice)
      ? "We’ll notify you again when a new minor or major version is available."
      : "Notice hidden for this visit. Your browser couldn’t save the preference."
    notice = undefined
    button.focus()
  }

  onMount(() => {
    mounted = true
    return clear
  })

  // Only a manual check or dismissal belongs to a particular section.
  $: if (feedbackSection !== undefined && feedbackSection !== section) clear()

  $: if (mounted) {
    if (canCheck) void check(false)
    else clear()
  }
</script>

<section aria-label="Software updates">
  <div>
    <span>Installed version {version}{installed ? "" : " (development build)"}</span>
    {#if canCheck}
      <button
        type="button"
        bind:this={button}
        on:click={() => check(true)}
        disabled={!!active}
      >Check for updates</button>
    {/if}
  </div>
  {#if canCheck}
    <div aria-live="polite">
      {#if notice}
        <span>Version {notice.version} is available.</span>
        <a href={guide} rel="noreferrer">How to update</a>
        <button type="button" on:click={hide}>Dismiss</button>
      {:else if message}
        <span>{message}</span>
      {/if}
    </div>
  {/if}
</section>

<style>
  section {
    flex-basis: 100%;
    min-width: 0;
    overflow-wrap: anywhere;
    text-align: center;
    color: #385571;
  }
  div {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0 1rem;
  }
  button, a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    color: #125fae;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  button {
    background: none;
    border: 0;
    padding: 0;
    font: inherit;
    cursor: pointer;
  }
  button:disabled {
    color: #385571;
    cursor: wait;
  }
</style>
