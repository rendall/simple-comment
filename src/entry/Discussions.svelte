<script lang="ts">
  import { onDestroy, tick } from "svelte"
  import type { AuthService } from "../lib/auth-service"
  import { Privilege, type User } from "../lib/simple-comment-types"
  import { getPublicErrorMessage } from "../lib/public-error"
  import { decodeDiscussionId } from "../lib/discussion-id"
  import { getTopicPage, type TopicPage, type TopicSort } from "./topic-browser"
  import More from "carbon-icons-svelte/lib/OverflowMenuHorizontal.svelte"
  import Breadcrumbs from "./Breadcrumbs.svelte"
  import Conversation from "./Conversation.svelte"
  import CreateDiscussion from "./CreateDiscussion.svelte"
  import DiscussionIdentifier from "./DiscussionIdentifier.svelte"
  import ManageDiscussion from "./ManageDiscussion.svelte"

  export let authService: AuthService
  export let currentUser: User
  export let viewerRevision: number
  export let getViewerRevision: () => number
  export let hash: string
  export let onAccessLost: () => void

  const listRoute = "#discussions"
  const href = (id: string) => listRoute + "/" + encodeURIComponent(id)
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })
  let search = ""
  const defaultQuery = { q: "", sort: "newest" as TopicSort, page: 1, limit: 25 }
  let query = defaultQuery
  let results: TopicPage | undefined
  let failure = ""
  let loading = false
  let generation = 0
  let resultArea: HTMLElement
  let returnTo: { id: string; top: number; offset?: number } | undefined
  let refreshOnReturn = false
  let managing = ""
  let renaming = false
  const missing = "This discussion is no longer at that identifier. Refresh Discussions and select it again."
  let renamedId = ""
  let createdId = ""
  let creating = false
  let pending = false
  $: canCreate = currentUser.isAdmin &&
    (currentUser.privilege === Privilege.Admin || currentUser.privilege === Privilege.Owner)

  const accessLost = () => {
    generation++
    search = ""
    query = defaultQuery
    results = returnTo = undefined
    renamedId = createdId = managing = ""
    creating = pending = renaming = false
    refreshOnReturn = loading = false
    failure = ""
    onAccessLost()
  }

  const managementAccessLost = (message: string) => {
    accessLost()
    failure = message
  }
  const sourceMissing = async () => {
    managing = ""
    results = undefined
    failure = missing
    await tick()
    if (document.activeElement === document.body) resultArea?.focus()
  }

  const load = async (next: typeof query, focus = true, savedId = "") => {
    renamedId = savedId
    const origin = document.activeElement
    query = next
    failure = ""
    loading = true
    managing = ""
    results = undefined
    const read = ++generation
    const current = () => read === generation && viewerRevision === getViewerRevision()
    try {
      const data = await getTopicPage(next)
      if (current()) results = data
    } catch (error) {
      if (!current()) return
      const status = (error as {status?: number})?.status
      if (status === 401 || status === 403) accessLost()
      failure = getPublicErrorMessage(error, "discussion")
    } finally {
      if (current()) {
        loading = false
        await tick()
        const stillHere = document.activeElement === origin ||
          (!origin?.isConnected && document.activeElement === document.body)
        if (focus && current() && stillHere) resultArea?.focus()
      }
    }
  }

  const submit = () => load({ ...query, q: search.trim(), page: 1 })
  const clear = () => {
    search = ""
    void submit()
  }
  const savePosition = (id: string, link?: HTMLAnchorElement) => {
    returnTo = { id, top: window.scrollY, offset: link?.getBoundingClientRect().top }
  }
  const canFinishCreation = () =>
    creating && canCreate && hash === listRoute && location.hash === listRoute &&
    viewerRevision === getViewerRevision()
  const openNewTopic = (id: string) => {
    createdId = id
    savePosition(id)
    refreshOnReturn = true
    location.hash = href(id)
  }

  // The list lives for this viewer and section only. Neither search text nor
  // private summaries go into history or browser storage.
  const enter = async (route: string) => {
    if (route !== href(createdId)) createdId = ""
    if (route !== listRoute) {
      if (renaming) refreshOnReturn = true
      managing = renamedId = ""
      creating = pending = renaming = false
      return
    }
    if (refreshOnReturn || (!results && !failure && !loading)) {
      refreshOnReturn = false
      await load(query, false)
    }
    await tick()
    const position = returnTo
    if (!resultArea || !position || hash !== listRoute) return
    const row = Array.from(resultArea.querySelectorAll("a"))
      .find(link => link.hash === href(position.id))
    ;(row ?? resultArea).focus({ preventScroll: true })
    // A creation form above the row may have closed while we were away.
    const top = row && position.offset !== undefined
      ? window.scrollY + row.getBoundingClientRect().top - position.offset
      : position.top
    window.scrollTo(0, top)
  }
  $: void enter(hash)
  $: discussionId = decodeDiscussionId(/^#discussions\/([^/]+)$/.exec(hash)?.[1])
  onDestroy(() => { generation++ })
</script>

{#if hash === listRoute}
  <Breadcrumbs />
  <div class="listing-heading">
    <h1 tabindex="-1">Discussions</h1>
    {#if canCreate}
      <button type="button" aria-expanded={creating} disabled={pending}
        on:click={() => creating = !creating}>
        {creating ? "Cancel" : "Create discussion"}
      </button>
    {/if}
  </div>
  {#if creating && canCreate}
    <CreateDiscussion bind:pending isCurrent={canFinishCreation} onOpen={openNewTopic}
      onAccessLost={managementAccessLost} />
  {/if}
  <form role="search" on:submit|preventDefault={submit}>
    <label for="discussion-search">Search by title or identifier</label>
    <div class="search">
      <input id="discussion-search" type="search" maxlength="100" bind:value={search}
        aria-describedby="discussion-search-tip" />
      <button class="submit" type="submit" disabled={renaming}>Search</button>
      {#if search || query.q}
        <button type="button" disabled={renaming} on:click={clear}>Clear search</button>
      {/if}
    </div>
    <small id="discussion-search-tip">Matches any part of the title or identifier, ignoring case.</small>
  </form>
  <div class="tools">
    <label>Sort by
      <select disabled={renaming} value={query.sort} on:change={event =>
        load({ ...query, page: 1, sort: event.currentTarget.value as TopicSort })}>
        <option value="newest">Newest created</option>
        <option value="oldest">Oldest created</option>
        <option value="title">Title A–Z</option>
      </select>
    </label>
  </div>
  <section bind:this={resultArea} class="results" tabindex="-1" aria-label="Discussion results">
    {#if renamedId}
      <p role="status">Discussion identifier changed to <a href={href(renamedId)}
        on:click={event => savePosition(renamedId, event.currentTarget)}>{renamedId}</a></p>
    {/if}
    {#if loading}
      <p role="status">Loading discussions…</p>
    {:else if failure}
      <p role="alert">{failure}</p>
      <button on:click={() => load(query)}>{failure === missing ? "Refresh discussions" : "Try again"}</button>
    {:else if results}
      {#if results.items.length}
        <ul>
          {#each results.items as topic (topic.id)}
            <li>
              <a href={href(topic.discussionId)} on:click={event => savePosition(topic.discussionId, event.currentTarget)}>
                <span>
                  <strong dir="auto">{topic.title || "Untitled discussion"}</strong>
                  <code>{topic.discussionId}</code>
                </span>
                {#if topic.isLocked}<span class="lock">Locked</span>{/if}
                <span class="metadata">
                  <span class:active={topic.commentCount > 0}>{topic.commentCount} {topic.commentCount === 1 ? "comment" : "comments"}</span>
                  · <time datetime={topic.dateCreated}>{date.format(new Date(topic.dateCreated))}</time>
                </span>
              </a>
              {#if canCreate}
                <button class="manage" disabled={renaming} aria-expanded={managing === topic.id}
                  aria-label={`Manage ${topic.title || "Untitled discussion"} (${topic.discussionId})`}
                  on:click={() => {
                    renamedId = ""
                    managing = managing === topic.id ? "" : topic.id
                  }}>
                  <More size={22} />
                </button>
                {#if managing === topic.id}
                  <div class="setup">
                    <ManageDiscussion {topic} bind:saving={renaming}
                      isCurrent={() => managing === topic.id && canCreate &&
                        hash === listRoute && location.hash === listRoute &&
                        viewerRevision === getViewerRevision()}
                      onSaved={id => load(query, true, id)}
                      onMissing={sourceMissing}
                      onAccessLost={managementAccessLost}
                    />
                  </div>
                {/if}
              {/if}
            </li>
          {/each}
        </ul>
      {:else if query.page > 1}
        <p role="status">There are no more discussions on this page.</p>
      {:else if query.q}
        <p role="status">No discussions match “{query.q}”.</p>
      {:else}
        <h2>No discussions yet</h2>
        {#if canCreate && !creating}
          <p>Here to add comments to a webpage? We can help you get started.</p>
          <a href="#connect">Connect your website</a>
        {/if}
      {/if}
      {#if results.hasMore || query.page > 1}
        <nav aria-label="Discussion pages">
          <button disabled={renaming || query.page <= 1} on:click={() => load({ ...query, page: query.page - 1 })}>Previous</button>
          <span>Page {query.page}</span>
          <button disabled={renaming || !results.hasMore || query.page >= 10000} on:click={() => load({ ...query, page: query.page + 1 })}>Next</button>
        </nav>
      {/if}
    {/if}
  </section>
{:else}
  {#if discussionId}
    {#key discussionId}
      <Conversation
        {authService} {currentUser} {viewerRevision} {getViewerRevision}
        {discussionId} onAccessLost={accessLost}
      >
        {#if canCreate && createdId === discussionId}
          <div class="setup">
            <div class="confirmation">
              <strong role="status">Discussion created</strong>
              <button on:click={event => {
                createdId = ""
                event.currentTarget.closest(".conversation")?.querySelector("h1")?.focus()
              }}>Dismiss</button>
            </div>
            <DiscussionIdentifier {discussionId} />
          </div>
        {/if}
      </Conversation>
    {/key}
  {:else}
    <Breadcrumbs parent="discussions" />
    <h1 tabindex="-1">Discussion unavailable</h1>
    <p role="alert">This discussion identifier is invalid.</p>
  {/if}
{/if}

<style>
  form, .tools { margin: 0 0 1rem; }
  .listing-heading, .confirmation, .search, .tools, .tools label, nav, li a {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .search { margin: 0.25rem 0; }
  input, button, select {
    box-sizing: border-box;
    background: white;
    color: inherit;
    min-height: 2.75rem;
    padding: 0.45rem 0.8rem;
    font: inherit;
    max-width: 100%;
    border: 1px solid #9db8d3;
    border-radius: 0.45rem;
  }
  input { flex: 1 1 15rem; min-width: 0; }
  button, select { cursor: pointer; }
  button, a { color: #125fae; }
  button:disabled { cursor: default; opacity: 0.55; }
  button:enabled:hover, li a:hover { background: #edf6ff; }
  .submit, .submit:enabled:hover { background: #136ac2; color: white; border-color: #136ac2; }
  .submit:enabled:hover { background: #0e559f; }
  .results { margin: 1rem 0; scroll-margin-top: 1rem; overflow-wrap: anywhere; }
  .results p[role="status"] a { white-space: pre-wrap; }
  ul { list-style: none; padding: 0; margin: 0; }
  .listing-heading, .confirmation { justify-content: space-between; margin-bottom: 0.8rem; }
  .listing-heading h1 { margin: 0; }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    border-top: 1px solid #d5e5f4;
  }
  .manage { display: grid; place-items: center; padding: 0; width: 2.75rem; border-color: transparent; }
  .manage[aria-expanded="true"] { background: #edf6ff; }
  .setup {
    grid-column: 1 / -1;
    background: #f5faff;
    border: 1px solid #d5e5f4;
    border-radius: 0.6rem;
    padding: 0.9rem 0.9rem 0.3rem;
    margin-bottom: 1rem;
    font-size: 1rem;
  }
  li:last-child { border-bottom: 1px solid #d5e5f4; }
  li a { padding: 0.8rem 0.35rem; text-decoration: none; }
  li a:hover strong { text-decoration: underline; }
  li a > span:first-child { flex: 1 1 16rem; min-width: 0; }
  code { display: block; font-size: 0.925rem; overflow-wrap: anywhere; white-space: pre-wrap; }
  code, .metadata, small { color: #4a637c; }
  .metadata { font-size: 0.95rem; font-variant-numeric: tabular-nums; }
  .metadata .active { font-weight: 600; color: #184a80; }
  .lock { background: #edf6ff; padding: 0.1rem 0.5rem; color: #184a80; border-radius: 0.3rem; font-size: 0.9rem; }
  nav { margin-top: 1rem; justify-content: space-between; }
  [role="alert"] { color: #983d2c; }
</style>
