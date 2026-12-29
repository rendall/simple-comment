<script lang="ts">
  import { onMount, onDestroy } from "svelte"
  import ChevronRight from "carbon-icons-svelte/lib/ChevronRight.svelte"
  import { readServerError } from "../lib/public-error"
  import { getTopicPage, type TopicPage } from "./topic-browser"
  import type { Choice } from "./connection"

  export let onSelect: (item: Choice) => void
  export let onAccessLost: () => void
  export let isCurrent: () => boolean
  export let known: Choice[]
  export let selected: Choice | undefined
  export let matched: Choice | undefined

  let query = ""
  let submitted = ""
  let page = 1
  let search: HTMLInputElement
  let results: TopicPage | undefined
  let pending = false
  let active = true

  // Keep the page's choices handy across pages, without changing search or pagination.
  $: items = results?.items ?? []
  $: pinned = submitted ? [] : known.map(choice =>
    items.find(item => item.discussionId === choice.discussionId) ?? choice)
  $: choices = [...pinned, ...items.filter(item =>
    !pinned.some(choice => choice.discussionId === item.discussionId))]

  const load = async (target: number, q: string) => {
    if (pending || !isCurrent()) return
    pending = true
    page = target
    submitted = q
    results = undefined
    try {
      const next = await getTopicPage({ q, page, limit: 5 })
      if (active && isCurrent()) results = next
    } catch (error) {
      if (!active || !isCurrent()) return
      const {status} = readServerError(error)
      if (status === 401 || status === 403) onAccessLost()
    } finally {
      if (active) pending = false
    }
  }

  onMount(() => {
    search.focus()
    void load(1,"")
  })
  onDestroy(() => active = false)
</script>

<form on:submit|preventDefault={() => load(1,query.trim())}>
  <label for="find-discussion">Search discussions</label>
  <div>
    <input id="find-discussion" type="search" bind:this={search} bind:value={query}
      placeholder="Title or identifier" maxlength="100" />
    <button type="submit" disabled={pending}>Search</button>
  </div>
</form>
{#if pending}
  <p role="status">Finding discussions…</p>
{:else}
  {#if !results}
    <p role="alert">Couldn’t load the list. Try the search again.</p>
  {:else if !choices.length}
    <p role="status">No discussions found.</p>
  {/if}
  {#each choices as item (item.discussionId)}
    <button type="button" class="result" class:pinned={pinned.includes(item)} on:click={() => onSelect(item)}>
      <span class="summary">
        {#if item.discussionId === selected?.discussionId}
          <strong class="caption">Currently selected</strong>
        {:else if item.discussionId === matched?.discussionId}
          <strong class="caption">Matches this page’s path</strong>
        {:else if pinned.includes(item)}
          <strong class="caption">Recently found</strong>
        {/if}
        <strong dir="auto">{item.title || "Untitled discussion"}</strong>
        <bdi>{item.discussionId}</bdi>
        <span class="count">{item.commentCount} {item.commentCount === 1 ? "comment" : "comments"}</span>
      </span>
      <span class="use">Use this discussion <ChevronRight size={18} /></span>
    </button>
  {/each}
  {#if results && (results.hasMore || page > 1)}
    <div>
      <button type="button" disabled={page === 1} on:click={() => load(page-1, submitted)}>Previous</button>
      <span role="status">Page {page}</span>
      <button type="button" disabled={!results.hasMore} on:click={() => load(page+1, submitted)}>Next</button>
    </div>
  {/if}
{/if}

<style>
  div { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; margin: 0.5rem 0 0.8rem; }
  input, button { font: inherit; color: inherit; background: white; border: 1px solid #9db8d3; border-radius: 0.5rem; padding: 0.55rem 0.7rem; }
  input { flex: 1 1 9rem; min-width: 0; }
  button { color: #125fae; cursor: pointer; }
  button:hover { background: #eef7ff; }
  button:disabled { opacity: 0.65; }
  .result { display: flex; align-items: center; gap: 0.5rem; text-align: left; width: 100%; margin-bottom: 0.5rem; overflow-wrap: anywhere; }
  .use { display: flex; align-items: center; gap: 0.25rem; font-size: 0.95rem; }
  @media(max-width: 35rem) { .result { flex-direction: column; align-items: stretch; } }
  .pinned { border-color: #3e86c2; background: #f0f7ff; }
  .pinned:hover { background: #e2efff; }
  .summary { flex: 1; min-width: 0; }
  strong { display: block; }
  .caption { font-size: 0.87rem; color: #285d83; }
  bdi, .count { font-size: 0.95rem; color: #375570; }
  .count { white-space: nowrap; margin-left: 0.6rem; }
</style>
