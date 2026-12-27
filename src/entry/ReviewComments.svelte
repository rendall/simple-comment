<script lang="ts">
  import { onDestroy, tick } from "svelte"
  import { approveComment } from "../apiClient"
  import type { AuthService } from "../lib/auth-service"
  import { decodeDiscussionId } from "../lib/discussion-id"
  import {
    heldCursor,
    type HeldComment,
    type HeldFilter,
    type HeldOrder,
    type HeldPage,
  } from "../lib/held-comments"
  import { apiRouteHint, readServerError } from "../lib/public-error"
  import type { User } from "../lib/simple-comment-types"
  import View from "carbon-icons-svelte/lib/View.svelte"
  import ActionIcon from "../components/ActionIcon.svelte"
  import PublicationStatus from "../components/PublicationStatus.svelte"
  import Breadcrumbs from "./Breadcrumbs.svelte"
  import Conversation from "./Conversation.svelte"
  import { getHeldComments } from "./held-client"

  export let authService: AuthService
  export let currentUser: User
  export let viewerRevision: number
  export let getViewerRevision: () => number
  export let hash: string
  export let onAccessLost: () => void

  const empty = {
    automatic: "No comments are awaiting moderation.",
    manual: "No comments are manually unpublished.",
    all: "No comments are awaiting moderation or unpublished.",
  }
  const routeFor = (item: HeldComment) =>
    `#review/${encodeURIComponent(item.topic?.discussionId ?? "_")}/${encodeURIComponent(item.id)}`

  let held: HeldFilter = "all"
  let order: HeldOrder = "oldest"
  let cursors: (string | undefined)[] = [undefined]
  let page: HeldPage | undefined
  let selected: HeldComment | undefined
  let draft = ""
  let posting = false
  let draftTopic: string | undefined
  let position: { id: string; index: number; top: number } | undefined
  let queue: HTMLDivElement
  let phase: "loading" | "ready" | "failed" | "advancing" | "approving" | "denied" = "loading"
  let status = ""
  let error = ""
  let actionId = ""

  // Only the active viewer's latest operation owns the displayed result.
  let generation = 0
  onDestroy(() => { generation++ })
  const owns = (operation: number) =>
    generation === operation && getViewerRevision() === viewerRevision

  const clearReview = () => {
    generation++
    page = undefined
    selected = undefined
    position = undefined
    cursors = [undefined]
    status = error = actionId = ""
    draft = ""
    phase = "denied"
    onAccessLost()
  }

  const lostAccess = (cause: unknown) => {
    const { status } = readServerError(cause)
    if (status !== 401 && status !== 403) return false
    clearReview()
    return true
  }

  const restore = async (target: typeof position, operation: number) => {
    await tick()
    if (!owns(operation) || !queue) return
    const rows = [...queue.querySelectorAll<HTMLElement>("article")]
    const row = rows.find(element => element.dataset.comment === target?.id)
      ?? rows[Math.min(target?.index ?? 0, rows.length - 1)]
    const focus = row ?? queue
    if (target) {
      focus.focus({ preventScroll: true })
      window.scrollTo(0, target.top)
    } else {
      focus.focus()
    }
  }

  const loadPage = async (restoreFocus = false, conflictId = "") => {
    const operation = ++generation
    phase = "loading"
    page = undefined
    status = error = actionId = ""
    try {
      const result = await getHeldComments({
        held, order, after: cursors[cursors.length - 1],
      })
      if (!owns(operation)) return
      page = result
      phase = "ready"
      if (conflictId) {
        if (result.items.some(item => item.id === conflictId)) {
          actionId = conflictId
          error = "This comment changed. Review the current text before trying again."
        } else {
          status = "The comment changed and is no longer on this page."
        }
      }
      if (restoreFocus) await restore(position, operation)
      if (owns(operation)) position = undefined
    } catch (cause) {
      if (!owns(operation) || lostAccess(cause)) return
      error = apiRouteHint(cause) || "We couldn’t load the review list."
      phase = "failed"
    }
  }

  const restart = (filter: HeldFilter, sort: HeldOrder) => {
    held = filter
    order = sort
    cursors = [undefined]
    position = undefined
    void loadPage()
  }

  const turn = (after?: string) => {
    cursors = after ? [...cursors, after] : cursors.slice(0, -1)
    void loadPage(true)
  }

  const approve = async (item: HeldComment, index: number) => {
    if (phase !== "ready") return
    const operation = ++generation
    phase = "approving"
    actionId = item.id
    status = error = ""
    const target = { id: item.id, index, top: window.scrollY }
    try {
      const response = await approveComment(item.id, item.text)
      if (!response.ok || response.status !== 200 || response.body !== "Comment approved")
        throw response
      if (!owns(operation) || !page) return
      page.items = page.items.filter(row => row.id !== item.id)
      status = item.isManuallyHeld ? "Comment published." : "Comment approved."
      phase = "ready"
      await restore(target, operation)
    } catch (cause) {
      if (!owns(operation) || lostAccess(cause)) return
      if (readServerError(cause).status === 409) {
        position = target
        await loadPage(true, item.id)
        return
      }
      phase = "ready"
      error = (item.isManuallyHeld ? "Publication could not be confirmed. " : "Approval could not be confirmed. ") + (apiRouteHint(cause) || "Refresh the list or try again.")
    }
  }

  const open = (item: HeldComment, index: number) => {
    position = { id: item.id, index, top: window.scrollY }
    selected = item
    location.hash = routeFor(item)
  }

  const next = async () => {
    if (!selected || phase !== "ready" || posting) return
    const operation = ++generation
    phase = "advancing"
    status = error = ""
    try {
      // The selected row may already have left the queue. Its ordering keys
      // still identify the first unread successor even at a page boundary.
      const result = await getHeldComments({
        held, order, after: heldCursor(selected), limit: 1,
      })
      if (!owns(operation)) return
      phase = "ready"
      if (posting) return
      if (!result.items.length) {
        status = "No more comments in this queue."
        return
      }
      selected = result.items[0]
      location.replace(routeFor(selected))
    } catch (cause) {
      if (!owns(operation) || lostAccess(cause)) return
      phase = "ready"
      error = apiRouteHint(cause) || "The next comment could not be loaded. Please try again."
    }
  }

  const route = (value: string) => {
    generation++
    if (phase === "denied") return
    status = error = actionId = ""
    posting = false
    if (value === "#review") {
      selected = undefined
      void loadPage(!!position)
    } else {
      if (!selected || routeFor(selected) !== value)
        selected = page?.items.find(row => routeFor(row) === value)
      phase = "ready"
    }
  }

  $: route(hash)
  $: context = /^#review\/([^/]+)\/([a-zA-Z0-9_-]+)$/.exec(hash)
  $: discussionId = decodeDiscussionId(context?.[1])

  // A new selection remounts Conversation. Only its topic and viewer own the draft.
  const scopeDraft = (topic?: string) => {
    if (draftTopic !== topic) draft = ""
    draftTopic = topic
  }
  $: scopeDraft(discussionId)
</script>

{#if hash === "#review" || phase === "denied"}
  <Breadcrumbs />
  <h1 tabindex="-1">Review comments</h1>
{/if}
{#if phase === "denied"}
  <p role="alert">Moderator access could not be verified.</p>
{:else if hash === "#review"}
  <div class="queue" bind:this={queue} tabindex="-1">
    <div class="controls">
      <label>Show
        <select value={held} disabled={phase === "approving"}
          on:change={e => restart(e.currentTarget.value as HeldFilter, order)}>
          <option value="automatic">Awaiting moderation</option>
          <option value="manual">Unpublished</option>
          <option value="all">Both states</option>
        </select>
      </label>
      <label>Order
        <select value={order} disabled={phase === "approving"}
          on:change={e => restart(held, e.currentTarget.value as HeldOrder)}>
          <option value="oldest">Oldest posted</option>
          <option value="newest">Newest posted</option>
        </select>
      </label>
      <button disabled={phase !== "ready"} on:click={() => loadPage()}>Refresh</button>
    </div>

    {#if phase === "loading"}
      <p role="status">Loading comments…</p>
    {:else if phase === "failed"}
      <p role="alert">{error}</p>
      <button on:click={() => loadPage(true)}>Try again</button>
    {:else if page}
      {#if status}<p role="status">{status}</p>{/if}
      {#if !page.items.length}
        <p role="status">
          {cursors.length > 1 || page.nextCursor
            ? "There are no comments left on this page."
            : empty[held]}
        </p>
      {:else}
        <p class="count">Page {cursors.length} · {page.items.length}
          {page.items.length === 1 ? "comment" : "comments"} shown</p>
      {/if}
      {#each page.items as item, index (item.id)}
        <article tabindex="-1" data-comment={item.id}>
          <div class="meta">
            <PublicationStatus manual={item.isManuallyHeld} reason={item.heldReason || "No reason recorded"} />
            <time datetime={item.dateCreated}>{new Date(item.dateCreated).toLocaleString()}</time>
          </div>
          <h2>{item.topic ? item.topic.title || item.topic.discussionId : "Discussion unavailable"}</h2>
          <p><strong dir="auto">{item.author?.name || "Unknown author"}</strong>
            {#if item.author} <bdi>@{item.author.id}</bdi>{/if}
          </p>
          <p class="text" dir="auto">{item.text}</p>
          {#if actionId === item.id && error}<p role="alert">{error}</p>{/if}
          <div class="actions">
            {#if item.topic}
              <button on:click={() => open(item, index)} disabled={phase === "approving"}>Open in context</button>
            {/if}
            <button class:primary={!item.isManuallyHeld}
              disabled={phase === "approving"} on:click={() => approve(item, index)}>
              {#if item.isManuallyHeld}
                <View size={18} /> {phase === "approving" && actionId === item.id ? "Publishing…" : "Publish"}
              {:else}
                <ActionIcon name="approve" /> {phase === "approving" && actionId === item.id ? "Approving…" : "Approve"}
              {/if}
            </button>
          </div>
        </article>
      {/each}
      {#if cursors.length > 1 || page.nextCursor}
        <div class="actions">
          <button disabled={phase !== "ready" || cursors.length === 1}
            on:click={() => turn()}>Previous page</button>
          <button disabled={phase !== "ready" || !page.nextCursor}
            on:click={() => turn(page?.nextCursor ?? undefined)}>Next page</button>
        </div>
      {/if}
    {/if}
  </div>
{:else}
  {#snippet navigation()}
    {#if selected}
      <button class="next" on:click={next} disabled={posting}
        aria-disabled={phase === "advancing" || posting} aria-busy={phase === "advancing"}>
        Next review item
      </button>
    {/if}
    {#if error}<p class="feedback" role="alert">{error}</p>{/if}
    {#if status}<p class="feedback" role="status">{status}</p>{/if}
  {/snippet}
  {#if context && discussionId}
    {#key hash}
      <Conversation {authService} {currentUser} {viewerRevision} {getViewerRevision}
        bind:draft bind:posting {discussionId} commentId={context[2]} onAccessLost={clearReview}>
        <svelte:fragment slot="navigation">{@render navigation()}</svelte:fragment>
      </Conversation>
    {/key}
  {:else}
    <Breadcrumbs parent="review" />
    <h1 tabindex="-1">Discussion unavailable</h1>
    {@render navigation()}
    <p role="alert">This discussion is unavailable. Return to the review list to check the comment.</p>
    {#if selected && !selected.topic}
      <p class="text" dir="auto">{selected.text}</p>
    {/if}
  {/if}
{/if}

<style>
  .queue, article { overflow-wrap: anywhere; }
  .controls, .actions, .meta {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .controls { align-items: end; }
  .controls, .actions { margin-block: 1rem; }
  .controls label {
    flex: 1 1 11rem;
    min-width: 0;
    font-weight: 600;
    font-size: 0.95rem;
  }
  button, select {
    box-sizing: border-box;
    max-width: 100%;
    min-height: 2.75rem;
    background: white;
    color: #125fae;
    padding: 0.5rem 0.85rem;
    border-radius: 0.5rem;
    border: 1px solid #9db8d3;
    font: inherit;
    font-size: 1rem;
    font-weight: 500;
    cursor: pointer;
  }
  select {
    display: block;
    margin-top: 0.25rem;
    width: 100%;
    color: #233d56;
  }
  button:focus-visible, select:focus-visible { outline: 2px solid #125fae; outline-offset: 2px; }
  button:hover:enabled { background: #edf6ff; border-color: #3287e6; }
  button.primary { color: white; background: #136ac2; border-color: #136ac2; }
  button.primary:hover:enabled { background: #0e559f; }
  button:disabled, button[aria-disabled="true"] { opacity: 0.65; cursor: default; }
  .next[aria-busy="true"] { cursor: progress; }
  .next { max-width: 46vw; font-size: 0.95rem; padding-inline: 0.65rem; }
  .feedback { grid-column: 1 / -1; margin: 0.3rem 0 0; font-size: 0.95rem; }
  .count, .meta, bdi { color: #49627c; font-size: 0.95rem; }
  .meta { justify-content: space-between; gap: 0.5rem; }
  .actions button { display: inline-flex; gap: 0.4rem; align-items: center; }
  article { padding-block: 1.25rem; border-top: 1px solid #d5e5f4; }
  article h2 { font-size: 1.15rem; line-height: 1.3; margin: 0.85rem 0 0; }
  article p { margin: 0.35rem 0; }
  article .actions { margin-bottom: 0; }
  .text {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-family: "SimpleComment comment", Georgia, serif;
    padding-block: 0.5rem;
  }
  [role="alert"] { color: #983d2c; }
</style>
