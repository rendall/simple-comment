<script lang="ts">
  import { onDestroy, onMount, setContext, tick } from "svelte"
  import { getOneDiscussion } from "../apiClient"
  import CommentInput from "../components/CommentInput.svelte"
  import CommentList from "../components/CommentList.svelte"
  import { threadComments } from "../frontend-utilities"
  import type { AuthService } from "../lib/auth-service"
  import { discussionViewer, discussionWriteFailed } from "../lib/discussion-viewer"
  import { getPublicErrorMessage } from "../lib/public-error"
  import type { Comment, Discussion, User } from "../lib/simple-comment-types"

  // The host keys this view by discussion/review selection and viewer.
  export let authService: AuthService
  export let currentUser: User
  export let viewerRevision: number
  export let getViewerRevision: () => number
  export let discussionId: string
  export let commentId = ""
  export let onAccessLost: () => void = () => {}

  setContext(discussionViewer, getViewerRevision)

  let panel: HTMLElement
  let heading: HTMLHeadingElement
  let discussion: Discussion | undefined
  let comments: Comment[] = []
  let showReply = ""
  let loading = true
  let failure = ""
  let outcome = ""
  let initialFocus = true
  let composer: HTMLDetailsElement
  let startedWriting = false
  let generation = 0
  let active = true

  const clearPrivateData = () => {
    generation++
    discussion = undefined
    comments = []
    outcome = showReply = ""
    loading = startedWriting = false
  }

  setContext(discussionWriteFailed, (error: unknown) => {
    if (!active || !discussion || viewerRevision !== getViewerRevision()) return
    const status = (error as {status?: number})?.status
    if (status !== 401 && status !== 403) return
    clearPrivateData()
    failure = "Access to this discussion could not be verified."
    onAccessLost()
  })

  const markSelection = async () => {
    await tick()
    if (!active || viewerRevision !== getViewerRevision() || !commentId) return
    const row = Array.from(panel.querySelectorAll<HTMLElement>("li.comment"))
      .find(item => item.id === commentId)
    if (!row) {
      outcome = "The selected comment is unavailable in this discussion."
      return
    }
    row.setAttribute("aria-current", "true")
    row.tabIndex = -1
    if (initialFocus) {
      row.focus({ preventScroll: true })
      row.scrollIntoView?.({ block: "start" })
      initialFocus = false
    }
  }

  const present = (topic: Discussion, replies: Comment[]) => {
    comments = replies
    discussion = threadComments(
      topic,
      comments,
      (a, b) => new Date(b.dateCreated).valueOf() - new Date(a.dateCreated).valueOf(),
      row => row.id === commentId || row.text !== null ||
        Boolean(row.isManuallyHeld || row.replies?.length || row.deletedReason)
    )
    void markSelection()
  }

  // A stale management link must never take the widget's first-visit CREATE path.
  const refreshDiscussion = async () => {
    const read = ++generation
    const current = () => active && read === generation && viewerRevision === getViewerRevision()
    if (!current()) return
    loading = true
    failure = ""
    try {
      const result = await getOneDiscussion(discussionId)
      if (!current()) return
      if (!result.ok) throw result
      const topic = result.body
      if (!topic || topic.id !== discussionId || topic.dateDeleted)
        throw { status: 404 }
      const replies = topic.replies ?? []
      if (!Array.isArray(replies)) throw new Error("Missing comment list")
      const selected = replies.find(row => row.id === commentId)
      // Some responses omit a deleted leaf. Keep its place after our
      // confirmed deletion without retaining any of the removed text.
      const removed = comments.find(row => row.id === commentId && row.dateDeleted)
      present(topic, !selected && removed ? [...replies, removed] : replies)
      if (selected) {
        outcome = selected.dateDeleted ? "Comment deleted."
          : selected.isApproved === true ? "This comment is now published." : ""
      }
    } catch (error) {
      if (!current()) return
      const status = (error as {status?: number})?.status
      const denied = status === 401 || status === 403
      if (status === 404 || denied) clearPrivateData()
      failure = status === 404 ? "This discussion is unavailable."
        : getPublicErrorMessage(error, "discussion")
      if (denied) onAccessLost()
    } finally {
      if (current()) loading = false
    }
  }

  const deleted = ({ detail }: CustomEvent<{commentId:string}>) => {
    if (!discussion) return
    present(discussion, comments.map(row => row.id === detail.commentId
      ? { id: row.id, parentId: row.parentId, dateCreated: row.dateCreated,
          text: null, dateDeleted: new Date() }
      : row))
    if (detail.commentId === commentId) {
      outcome = "Comment deleted."
    }
    void refreshDiscussion()
  }

  const saved = ({ detail }: CustomEvent<{comment: Comment}>) => {
    if (!discussion) return
    const { comment } = detail
    if (comment.parentId === discussionId && !comments.some(row => row.id === comment.id))
      composer.open = false
    present(discussion, [comment, ...comments.filter(row => row.id !== comment.id)])
    if (loading) void refreshDiscussion()
  }

  onMount(() => {
    heading.focus()
    void refreshDiscussion()
  })
  onDestroy(() => { active = false })
</script>

<section class="conversation" bind:this={panel}>
  <h2 tabindex="-1" bind:this={heading}>{discussion?.title || discussionId}</h2>
  {#if discussion}
    <slot />
  {/if}
  {#if failure}
    <p role="alert">{failure}</p>
    <button on:click={refreshDiscussion}>Try again</button>
  {:else if loading}
    <p role="status">{discussion ? "Refreshing discussion…" : "Loading discussion…"}</p>
  {/if}
  {#if outcome}<p role="status">{outcome}</p>{/if}
  {#if discussion}
    <div class="simple-comment">
      <section class="simple-comment-discussion">
        <details bind:this={composer} on:toggle={() => { if (composer?.open) startedWriting = true }}>
          <summary>Write a comment</summary>
          {#if startedWriting}
            <CommentInput
              {authService}
              commentId={discussionId}
              {currentUser}
              on:posted={saved}
            />
          {/if}
        </details>
        {#if discussion.replies?.length}
          <CommentList
            {authService}
            {currentUser}
            {showReply}
            replies={discussion.replies}
            {refreshDiscussion}
            {viewerRevision}
            on:reply={event => (showReply = event.detail.commentId)}
            on:delete={deleted}
            on:posted={saved}
            on:updated={saved}
          />
        {:else}
          <p>No comments yet.</p>
        {/if}
      </section>
    </div>
  {/if}
</section>

<style>
  .conversation { overflow-wrap: anywhere; }
  h2 { margin: 0.75rem 0 0.5rem; line-height: 1.25; }
  [role="alert"] { color: #983d2c; }
  button, summary {
    color: #125fae;
    cursor: pointer;
    font: inherit;
    border: 0;
    background: none;
    padding: 0.65rem 0;
  }
  .conversation .simple-comment { width: 100%; background: white; }
  .conversation .simple-comment-discussion { margin: 1rem 0; }
  details { margin-bottom: 1.25rem; }
  .conversation :global(li.comment[aria-current="true"]) {
    scroll-margin-top: 1.5rem;
  }
  .conversation :global(li.comment[aria-current="true"] > .comment-body) {
    background: #edf6ff;
    border-radius: 0.4rem;
    box-shadow: 0 0 0 0.35rem #edf6ff;
  }
  .conversation :global(.comment-footer.button-row),
  .conversation :global(.button-row .overflow-menu) {
    flex-wrap: wrap;
  }
  .conversation :global(.comment-footer.button-row button) {
    min-height: 2.75rem;
    min-width: 2.75rem;
  }
  @media (max-width: 40rem) {
    .conversation :global(.simple-comment-discussion ul.comment-replies:not(.is-root):not(.is-deep)) {
      margin-left: 0.5rem;
    }
    .conversation :global(.simple-comment-discussion ul.comment-replies li.comment .comment-body) {
      padding-left: 0.75rem;
    }
    .conversation :global(.simple-comment-discussion ul.comment-replies li.comment::after) {
      left: 0.5rem;
    }
    .conversation :global(.simple-comment-discussion ul.comment-replies li.comment .comment-header .comment-info) {
      flex-direction: column;
    }
    .conversation :global(.button-row) { flex-wrap: wrap; gap: 0.35rem; }
    .conversation :global(.simple-comment button) { max-width: 100%; height: auto; min-height: 2.75rem; }
  }
</style>
