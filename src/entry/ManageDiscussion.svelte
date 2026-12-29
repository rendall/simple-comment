<script lang="ts">
  import { tick } from "svelte"
  import { apiRequest, objToQuery } from "../apiClient"
  import { isDiscussionId } from "../lib/discussion-id"
  import { apiRouteHint, getPublicErrorMessage } from "../lib/public-error"
  import type { TopicSummary } from "./topic-browser"
  import DiscussionIdentifier from "./DiscussionIdentifier.svelte"

  export let topic: TopicSummary
  export let saving = false
  export let isCurrent: () => boolean
  export let onSaved: (id: string) => void
  export let onMissing: () => void
  export let onAccessLost: (message: string) => void

  const uncertain = "The change could not be confirmed. Check Discussions before trying again."
  let action: HTMLButtonElement
  let input: HTMLInputElement
  let state: "view" | "editing" | "conflict" = "view"
  let value = ""
  let error = ""
  // An existing identifier can itself end in a space. Keep the source exact.
  $: unchanged = value === topic.discussionId || value.trim() === topic.discussionId

  const start = async () => {
    value = topic.discussionId
    error = ""
    state = "editing"
    await tick()
    input?.focus()
  }

  const cancel = async () => {
    state = "view"
    await tick()
    action?.focus()
  }

  const save = async () => {
    if (saving || !isCurrent() || unchanged) return
    value = value.trim()
    if (!isDiscussionId(value)) {
      error = "Use lowercase letters, digits and hyphens, or a path beginning with /."
      input.focus()
      return
    }

    saving = true
    state = "editing"
    error = ""
    const current = () => input?.isConnected && isCurrent()
    try {
      const response = await apiRequest("/topic/" + encodeURIComponent(topic.discussionId), {
        method: "PUT",
        body: objToQuery({ newDiscussionId: value, expectedId: topic.id }),
      })
      if (!current()) return
      saving = false
      if (response.redirected) error = uncertain
      else if (response.status === 204) onSaved(value)
      else if (response.status === 404) onMissing()
      else if (response.status === 409) state = "conflict"
      else if (response.status === 401 || response.status === 403)
        onAccessLost(getPublicErrorMessage(response, "discussion"))
      else if (response.status === 400) error = getPublicErrorMessage(response, "discussion")
      else error = uncertain
    } catch (failure) {
      if (!current()) return
      saving = false
      error = (uncertain + " " + apiRouteHint(failure)).trim()
    }
    await tick()
    if (current() && (document.activeElement === document.body || input.form?.contains(document.activeElement)))
      input.focus()
  }
</script>

{#if state === "view"}
  <DiscussionIdentifier discussionId={topic.discussionId} />
  <button bind:this={action} type="button" on:click={start}>Change discussion identifier</button>
{:else}
  <form on:submit|preventDefault={save}>
    <label for="new-discussion-identifier">New discussion identifier</label>
    <input id="new-discussion-identifier" bind:this={input} bind:value
      disabled={saving} spellcheck="false" autocapitalize="off"
      aria-describedby="identifier-warning" on:input={() => { state = "editing"; error = "" }} />
    <p id="identifier-warning">
      Pages using the old identifier will no longer open this conversation on their next visit.
      If automatic creation is enabled, they may start a new empty discussion.
      Update any embed that specifies the old identifier.
    </p>
    {#if state === "conflict"}
      <p role="alert">
        Another discussion already uses <code>{value}</code>.
        This discussion still uses <code>{topic.discussionId}</code>.
      </p>
      <a href={"#discussions/" + encodeURIComponent(value)}>View discussion</a>
    {:else if error}
      <p role="alert">{error}</p>
    {/if}
    <button class="save" type="submit" disabled={saving || unchanged}>
      {saving ? "Saving…" : "Save"}
    </button>
    <button type="button" disabled={saving} on:click={cancel}>Cancel</button>
  </form>
{/if}

<style>
  input, button {
    background: white;
    color: inherit;
    border: 1px solid #9db8d3;
    border-radius: 0.45rem;
    padding: 0.6rem 0.75rem;
    font: inherit;
    box-sizing: border-box;
    max-width: 100%;
  }
  input { display: block; width: 100%; margin-top: 0.35rem; }
  button, a { color: #125fae; margin: 0.25rem 0.4rem 0.6rem 0; cursor: pointer; }
  .save { background: #136ac2; color: white; border-color: #136ac2; }
  button:disabled { cursor: default; opacity: 0.55; }
  p { margin: 0.6rem 0; }
  code { white-space: pre-wrap; }
  [role="alert"] { color: #983d2c; }
</style>
