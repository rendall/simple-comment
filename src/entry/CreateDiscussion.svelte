<script lang="ts">
  import { onDestroy, onMount } from "svelte"
  import { apiRequest, objToQuery, resolveBody } from "../apiClient"
  import { getPublicErrorMessage, readServerError } from "../lib/public-error"

  export let onOpen: (id: string, created: boolean) => void
  export let onAccessLost: (message: string) => void

  let title = ""
  let id = ""
  export let pending = false
  let titleInput: HTMLInputElement
  onMount(() => titleInput.focus())
  let error = ""
  let duplicate = ""
  let active = true
  onDestroy(() => {
    active = false
  })

  const clearFeedback = () => {
    error = ""
    duplicate = ""
  }

  const create = async () => {
    if (pending) return
    clearFeedback()
    if (!title.trim()) {
      error = "Enter a discussion title."
      return
    }
    if (!/^[a-z0-9-]+$/.test(id)) {
      error = "Use lowercase letters, digits and hyphens for the identifier."
      return
    }
    const requested = id
    pending = true
    try {
      const response = await apiRequest("/topic?manual=true", {
        method: "POST",
        body: objToQuery({ id: requested, title: title.trim(), isLocked: false }),
      }).then(response => resolveBody(response))
      if (response.status !== 201) {
        error = "Creation could not be confirmed. Check Discussions before trying again."
        return
      }
    } catch (failure) {
      if (!active) return
      const { status } = readServerError(failure)
      if (status === 409) {
        duplicate = requested
        error = "A discussion with this identifier already exists."
      } else {
        error = getPublicErrorMessage(failure, "discussion")
        if (status === 401 || status === 403) onAccessLost(error)
      }
      return
    } finally {
      if (active) pending = false
    }
    if (active) onOpen(requested, true)
  }
</script>

<form on:submit|preventDefault={create} on:input={clearFeedback}>
  <label for="new-topic-title">Discussion title</label>
  <input id="new-topic-title" bind:this={titleInput} bind:value={title} disabled={pending} required dir="auto" />
  <label for="new-topic-id">Discussion identifier</label>
  <input
    id="new-topic-id"
    bind:value={id}
    disabled={pending}
    required
    spellcheck={false}
    autocapitalize="off"
    autocomplete="off"
    aria-describedby="new-topic-help"
    placeholder="spring-festival"
  />
  <p id="new-topic-help">
    Your website uses this identifier to open the discussion. Choose a unique
    combination of lowercase letters, digits and hyphens.
  </p>
  {#if error}<p role="alert">{error}</p>{/if}
  <div class="actions">
    <button type="submit" disabled={pending}>
      {pending ? "Creating…" : "Create discussion"}
    </button>
    {#if duplicate}
      <button type="button" class="existing" on:click={() => onOpen(duplicate, false)}>
        Open existing discussion
      </button>
    {/if}
  </div>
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
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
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
  .existing {
    background: white;
    color: #125fae;
  }
</style>
