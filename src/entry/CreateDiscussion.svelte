<script lang="ts">
  import { onDestroy, onMount } from "svelte"
  import { apiRequest, objToQuery, resolveBody, toSlug } from "../apiClient"
  import { apiRouteHint, getPublicErrorMessage, readServerError } from "../lib/public-error"

  export let onOpen: (id: string) => void
  export let onAccessLost: (message: string) => void
  export let isCurrent: () => boolean
  export let pending = false

  const uncertain = "Creation could not be confirmed. Check Discussions before trying again."
  const suffixCount = 36 ** 4
  let title = ""
  let titleInput: HTMLInputElement
  let error = ""
  let active = true
  onMount(() => titleInput.focus())
  onDestroy(() => {
    active = false
  })

  const create = async () => {
    if (pending || !isCurrent()) return
    const name = title.trim()
    if (!name) {
      error = "Enter a discussion title."
      return
    }

    // Leave room for a hyphen and four characters within the 100-character search limit.
    const slug = toSlug(name)
    const base = slug.length <= 95 ? slug : ""
    let suffix = Math.floor(Math.random() * suffixCount)
    const nextId = () =>
      `${base || "discussion"}-${(suffix++ % suffixCount).toString(36).padStart(4, "0")}`

    error = ""
    pending = true
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const discussionId = attempt === 0 && base ? base : nextId()
        const response = await apiRequest("/topic?manual=true", {
          method: "POST",
          body: objToQuery({ discussionId, title: name, isLocked: false }),
        })
        if (!active || !isCurrent()) return
        if (response.redirected) {
          error = uncertain
          if (response.status === 401 || response.status === 403) onAccessLost(error)
          return
        }
        // Only a conflict from the manual endpoint proves this attempt did not create a topic.
        if (response.status === 409) continue
        if (!response.ok) await resolveBody(response)
        if (response.status === 201) onOpen(discussionId)
        else error = uncertain
        return
      }
      error = "Could not create a unique identifier after three attempts. Try again."
    } catch (failure) {
      if (!active || !isCurrent()) return
      const { status } = readServerError(failure)
      error = !status || status === 409 || status >= 500
        ? (uncertain + " " + apiRouteHint(failure)).trim()
        : getPublicErrorMessage(failure, "discussion")
      if (status === 401 || status === 403) onAccessLost(error)
    } finally {
      if (active) pending = false
    }
  }
</script>

<form on:submit|preventDefault={create} on:input={() => error = ""}>
  <label for="new-topic-title">Discussion title</label>
  <input id="new-topic-title" bind:this={titleInput} bind:value={title} disabled={pending} required dir="auto" />
  {#if error}<p role="alert">{error}</p>{/if}
  <button type="submit" disabled={pending}>
    {pending ? "Creating…" : "Create discussion"}
  </button>
</form>

<style>
  form {
    margin-bottom: 1rem;
    padding: 1rem;
    background: #f5faff;
    border-radius: 0.75rem;
  }
  label, input {
    display: block;
  }
  input {
    box-sizing: border-box;
    width: 100%;
    margin: 0.3rem 0 0.8rem;
    padding: 0.65rem;
    border: 1px solid #9db8d3;
    border-radius: 0.45rem;
    font: inherit;
    color: inherit;
  }
  p {
    margin: 0.4rem 0 0.9rem;
    font-size: 1rem;
  }
  [role="alert"] {
    color: #983d2c;
  }
  button {
    background: #136ac2;
    border: 1px solid #136ac2;
    border-radius: 0.5rem;
    color: white;
    cursor: pointer;
    font: inherit;
    padding: 0.55rem 0.9rem;
  }
  button:disabled {
    cursor: wait;
    opacity: 0.7;
  }
</style>
