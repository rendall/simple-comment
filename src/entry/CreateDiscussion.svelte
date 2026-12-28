<script lang="ts">
  import { onDestroy, onMount } from "svelte"
  import { apiRequest, objToQuery, resolveBody, toSlug } from "../apiClient"
  import { isDiscussionId } from "../lib/discussion-id"
  import { apiRouteHint, getPublicErrorMessage, readServerError } from "../lib/public-error"
  import type { Choice } from "./connection"

  export let onOpen: (id: string, title: string) => void
  export let onAccessLost: (message: string) => void
  export let isCurrent: () => boolean
  export let pending = false
  export let initialTitle = ""
  export let initialDiscussionId: string | undefined = undefined
  export let known: Choice[] = []
  export let onUse: ((choice: Choice) => void) | undefined = undefined
  export let onConflict: ((id: string) => Promise<void>) | undefined = undefined

  const uncertain = "Creation could not be confirmed. Check Discussions before trying again."
  const suffixCount = 36 ** 4
  let suffix = Math.floor(Math.random() * suffixCount)
  const withSuffix = (base: string, value: number) =>
    `${base || "discussion"}-${(value % suffixCount).toString(36).padStart(4, "0")}`

  // Use a fresh title suggestion for an already occupied path. A later
  // conflict must leave the owner's draft intact.
  const separate = known.some(item => item.discussionId === initialDiscussionId)
  let title = separate ? "" : initialTitle
  let discussionId = separate ? "" : initialDiscussionId ?? ""
  let chosen = !separate && initialDiscussionId !== undefined
  let titleInput: HTMLInputElement
  let idInput: HTMLInputElement
  let error = ""
  let conflictId: string | undefined
  let active = true
  // Leave room for a suffix within the 100-character search limit.
  $: slug = toSlug(title)
  $: base = slug.length <= 95 ? slug : ""
  $: if (!chosen) discussionId = title.trim() ? base || withSuffix("", suffix) : ""
  $: nameInUse = conflictId === discussionId.trim()
  $: taken = known.find(item => item.discussionId === discussionId.trim())
  $: blocked = !!taken || nameInUse
  $: existing = taken ?? (!nameInUse && known.find(item => item.discussionId === initialDiscussionId))

  onMount(() => titleInput.focus())
  onDestroy(() => {
    active = false
  })

  const create = async () => {
    if (pending || blocked || !isCurrent()) return
    const name = title.trim()
    if (!name) {
      error = "Enter a discussion title."
      return
    }

    discussionId = discussionId.trim()
    if (!isDiscussionId(discussionId)) {
      error = "Use lowercase letters, digits and hyphens, or a path beginning with /."
      idInput.focus()
      return
    }

    error = ""
    pending = true
    try {
      // The fallback suggestion already uses the first suffix.
      let next = base ? suffix : suffix + 1
      for (let attempt = 0; attempt < 3; attempt++) {
        const candidate = attempt === 0 ? discussionId : withSuffix(base, next++)
        const response = await apiRequest("/topic?manual=true", {
          method: "POST",
          body: objToQuery({ discussionId: candidate, title: name, isLocked: false }),
        })
        if (!active || !isCurrent()) return
        if (response.redirected) {
          error = uncertain
          if (response.status === 401 || response.status === 403) onAccessLost(error)
          return
        }
        if (response.status === 409) {
          if (!chosen) continue
          await onConflict?.(candidate)
          if (!active || !isCurrent()) return
          conflictId = candidate
          return
        }
        if (!response.ok) await resolveBody(response)
        if (response.status === 201) onOpen(candidate, name)
        else error = uncertain
        return
      }
      suffix = next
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
  <label for="new-topic-id">Discussion identifier</label>
  <input id="new-topic-id" bind:this={idInput} bind:value={discussionId} on:input={() => chosen = true}
    disabled={pending} required dir="auto" spellcheck="false" autocapitalize="off"
    aria-describedby="new-topic-help" />
  <p id="new-topic-help">
    {#if taken}
      To start a separate conversation, enter a different name here.
    {:else if separate}
      We’ll include this name in the code so your page opens the new conversation.
    {:else if initialDiscussionId?.startsWith("/") && discussionId.trim() === initialDiscussionId}
      This path lets the standard embed open this discussion on your page.
    {:else if initialDiscussionId}
      The standard embed uses <bdi>{initialDiscussionId}</bdi>.
      We’ll include your chosen identifier in the code for this page.
    {:else}
      A name like <bdi>kevät-juhla</bdi> tells a page which discussion to open.
      For the standard embed, use the path suggested by Connect your website, such as <bdi>/kevät/</bdi>.
    {/if}
    {#if !chosen && !taken}If the suggested name is taken, we’ll add a short suffix.{/if}
  </p>
  {#if nameInUse && !taken}
    <p role="alert">
      A discussion already uses <bdi>{conflictId}</bdi>. Enter a different name to start a new one.
      <a href={"#discussions/" + encodeURIComponent(discussionId.trim())} target="_blank" rel="noopener noreferrer">
        View discussion in a new tab
      </a>
    </p>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
  <button type="submit" disabled={pending || blocked}>
    {pending ? "Creating…" : "Create discussion"}
  </button>
  {#if existing && onUse}
    <div class="existing">
      <div role="status">
        {existing.discussionId === initialDiscussionId
          ? "There’s already a discussion for this path."
          : "A discussion already uses this name."}
        <strong dir="auto">{existing.title || "Untitled discussion"}</strong>
        <bdi>{existing.discussionId}</bdi>
      </div>
      <div class="actions">
        <button type="button" class:secondary={!taken} disabled={pending} on:click={() => existing && onUse?.(existing)}>Use this discussion</button>
        {#if taken}
          <a href={"#discussions/" + encodeURIComponent(taken.discussionId)} target="_blank" rel="noopener noreferrer">
            View discussion in a new tab
          </a>
        {/if}
      </div>
    </div>
  {/if}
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
    overflow-wrap: anywhere;
    line-height: 1.5;
    font-size: 0.95rem;
  }
  a { color: #125fae; }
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
    cursor: not-allowed;
    background: #e2ebf5;
    border-color: #e2ebf5;
    color: #536779;
  }
  .existing { margin-top: 1rem; padding-top: 0.9rem; border-top: 1px solid #c6dced; overflow-wrap: anywhere; }
  .existing strong { display: block; margin-top: 0.4rem; }
  .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 0.8rem; margin-top: 0.6rem; }
  .secondary { color: #125fae; background: white; }
  .secondary:hover { background: #eef7ff; }
</style>
