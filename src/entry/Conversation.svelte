<script lang="ts">
  import { onDestroy, onMount, setContext, tick } from "svelte"
  import { getOneDiscussion } from "../apiClient"
  import Breadcrumbs from "./Breadcrumbs.svelte"
  import ActionIcon from "../components/ActionIcon.svelte"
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
  let header: HTMLElement
  let headerWidth: number
  let headerHeight: number
  let lastJump: number
  let discussion: Discussion | undefined
  let comments: Comment[] = []
  let showReply = ""
  let loading = true
  let failure = ""
  let outcome = ""
  let deletionOutcome = ""
  let initialFocus = true
  export let draft = ""
  export let posting = false
  let generation = 0
  let active = true

  const clearPrivateData = () => {
    generation++
    discussion = undefined
    comments = []
    outcome = deletionOutcome = showReply = ""
    draft = ""
    loading = false
  }

  setContext(discussionWriteFailed, (error: unknown) => {
    if (!active || !discussion || viewerRevision !== getViewerRevision()) return
    const status = (error as {status?: number})?.status
    if (status !== 401 && status !== 403) return
    clearPrivateData()
    failure = "Access to this discussion could not be verified."
    onAccessLost()
  })

  const measureBar = () =>
    panel.style.setProperty("--review-clearance", header.offsetHeight + 12 + "px")

  const offset = (row: HTMLElement) =>
    window.scrollY + (row.closest("ul.comment-replies.is-root")?.scrollTop ?? 0)

  const reveal = (row: HTMLElement) => {
    row.scrollIntoView?.({ block: "start" })
    lastJump = offset(row)
  }

  // Reflow on rotation and feedback after Next can cover the selection.
  // Follow it only until the reader scrolls away or moves into the thread.
  const reflow = () => {
    measureBar()
    const row = panel.querySelector<HTMLElement>('li[aria-current="true"]')
    // Scroll anchoring can adjust by the height of new toolbar feedback.
    if (!row || Math.abs(offset(row) - lastJump) > header.offsetHeight) return
    if (row === document.activeElement || header.contains(document.activeElement)) reveal(row)
  }
  $: if (commentId && headerWidth && headerHeight) reflow()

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
      measureBar()
      reveal(row)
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
      if (!topic || topic.discussionId !== discussionId || topic.dateDeleted ||
        typeof topic.id !== "string" || !topic.id)
        throw { status: 404 }
      const replies = topic.replies ?? []
      if (!Array.isArray(replies)) throw new Error("Missing comment list")
      const selected = replies.find(row => row.id === commentId)
      // Some responses omit a deleted leaf. Keep its place after our
      // confirmed deletion without retaining any of the removed text.
      const removed = comments.find(row => row.id === commentId && row.dateDeleted)
      present(topic, !selected && removed ? [...replies, removed] : replies)
      if (selected) {
        outcome = selected.dateDeleted ? deletionOutcome || "Comment unavailable."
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
    const own = comments.find(row => row.id === detail.commentId)?.user?.id === currentUser.id
    present(discussion, comments.map(row => row.id === detail.commentId
      ? { id: row.id, parentId: row.parentId, dateCreated: row.dateCreated,
          text: null, dateDeleted: new Date() }
      : row))
    if (detail.commentId === commentId) {
      outcome = deletionOutcome = own ? "Comment deleted." : "Comment removed."
    }
    void refreshDiscussion()
  }

  const saved = ({ detail }: CustomEvent<{comment: Comment}>) => {
    if (!discussion) return
    const { comment } = detail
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
  <section bind:this={header} bind:clientWidth={headerWidth} bind:offsetHeight={headerHeight}
    class:review-bar={!!commentId}
    aria-label={commentId ? "Review navigation" : undefined}>
    <Breadcrumbs parent={commentId ? "review" : "discussions"} />
    <h1 dir="auto" tabindex="-1" bind:this={heading} title={discussion?.title}>
      {discussion ? discussion.title || "Untitled discussion" : loading ? "Discussion" : "Discussion unavailable"}
    </h1>
    <slot name="navigation" />
  </section>
  <slot />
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
        {#if !showReply || posting}
          <CommentInput {authService} commentId={discussion.id} {currentUser}
            bind:commentText={draft} bind:posting on:posted={saved} />
        {:else}
          <div class="button-row">
            <button class="comment-reply-button" on:click={() => showReply = ""}>
              <ActionIcon name="reply" /> Reply
            </button>
          </div>
        {/if}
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
  [role="alert"] { color: #983d2c; }
  button {
    color: #125fae;
    cursor: pointer;
    font: inherit;
    border: 0;
    background: none;
    padding: 0.65rem 0;
  }
  .conversation .simple-comment { width: 100%; background: white; }
  .conversation .simple-comment-discussion { margin: 1rem 0; }
  .review-bar {
    position: sticky;
    top: 0;
    z-index: 2;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 0.75rem;
    padding-block: 0.45rem 0.65rem;
    background: white;
    border-bottom: 1px solid #d5e5f4;
  }
  .review-bar ~ .simple-comment :global(:is(button, textarea, input, a, [tabindex])) {
    scroll-margin-top: var(--review-clearance);
  }
  .review-bar :global(nav) {
    grid-column: 1 / -1;
    margin-bottom: 0.25rem;
  }
  .conversation .review-bar h1 {
    margin: 0;
    font-size: 1.15rem;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .conversation :global(li.comment[aria-current="true"] > .comment-body) {
    background: #edf6ff;
    border-radius: 0.4rem;
    box-shadow: 0 0 0 0.35rem #edf6ff;
  }
  @media (max-width: 40rem) {
    .conversation :global(.button-row) { flex-wrap: wrap; gap: 0.35rem; }
    .conversation :global(.simple-comment button) { max-width: 100%; height: auto; min-height: 2.75rem; }
  }
</style>
