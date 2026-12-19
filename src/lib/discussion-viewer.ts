import { getContext } from "svelte"

export const discussionViewer = Symbol("discussion viewer")

export const useViewerRevision = () =>
  getContext<() => number>(discussionViewer) ?? (() => 0)

// A containing workspace can respond to failed writes in any nested row.
export const discussionWriteFailed = Symbol("discussion write failed")
export const useWriteFailure = () =>
  getContext<((error: unknown, moderation?: boolean) => void) | undefined>(
    discussionWriteFailed
  )
