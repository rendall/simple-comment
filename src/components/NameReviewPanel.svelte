<script lang="ts">
  import { onDestroy } from "svelte"
  import { getNameReviews, reviewName } from "../apiClient"
  import type { NameReview, NameReviewAction } from "../lib/simple-comment-types"

  let entries: NameReview[] = []
  let accountId = ""
  let loadedAccountId: string | undefined
  let busy = false
  let error = ""
  let closed = false

  const load = async (id?: string) => {
    loadedAccountId = id
    try {
      const result = await getNameReviews(id)
      if (closed) return
      if (!result.ok) {
        entries = []
        error = "Could not load names for review."
        return
      }
      entries = result.body
    } catch {
      if (!closed) {
        entries = []
        error = "Could not load names for review."
      }
    }
  }

  const search = async (event?: SubmitEvent) => {
    event?.preventDefault()
    if (busy) return
    busy = true
    error = ""
    await load(accountId.trim() || undefined)
    if (!closed) busy = false
  }

  const act = async (entry: NameReview, action: NameReviewAction) => {
    const revision = action === "hide" ? entry.publicRevision : entry.pendingName?.revision
    if (busy || revision === undefined) return
    busy = true
    error = ""
    try {
      await reviewName(entry.id, action, revision)
      if (!closed) await load(loadedAccountId)
    } catch (failure) {
      if (closed) return
      if ((failure as { status?: number } | null)?.status === 409) {
        error = "The name changed. Review the current submission."
        await load(loadedAccountId)
      } else {
        error = "Could not update the name."
      }
    } finally {
      if (!closed) busy = false
    }
  }

  onDestroy(() => {
    closed = true
  })
  void search()
</script>

<section aria-label="Display name review">
  <form on:submit={search}>
    <label>Account handle <input bind:value={accountId} /></label>
    <button disabled={busy}>Find account</button>
  </form>
  {#if error}<p role="alert">{error}</p>{/if}
  {#if busy}<p role="status">Loading name review…</p>{/if}
  {#if entries.length}
    <ul>
      {#each entries as entry (entry.id)}
        <li>
          <div>@{entry.id} · <bdi>{entry.name}</bdi></div>
          {#if entry.pendingName}
            <p>Proposed name <bdi>{entry.pendingName.name}</bdi></p>
            <button type="button" disabled={busy} on:click={() => act(entry, "approve")}>Approve name</button>
            <button type="button" disabled={busy} on:click={() => act(entry, "dismiss")}>Dismiss name</button>
          {/if}
          {#if entry.publicRevision !== undefined}
            <button type="button" disabled={busy} on:click={() => act(entry, "hide")}>Hide public name</button>
          {/if}
        </li>
      {/each}
    </ul>
  {:else if !busy && !error}
    <p>No names to review.</p>
  {/if}
</section>
