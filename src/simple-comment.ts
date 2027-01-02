import { currentWebpage } from "./lib/webpage"
import { mount } from "svelte"
import { prepareApi } from "./lib/api-base"
import SimpleComment from "./components/SimpleComment.svelte"

declare global {
  interface Window {
    loadSimpleComment: (options: Options) => void
    setSimpleCommentDiscussion: (discussionId: string) => void
    setSimpleCommentOptions: (setupOptions: { [key: string]: unknown }) => void
  }
}

let simpleComment

const mounted = new WeakSet<HTMLElement>()

type Options = {
  cancel: boolean
  discussionId: string
  target?: HTMLElement
  title: string
}

let options: Options = {
  cancel: false,
  discussionId: window.location.pathname,
  title: document.title,
}

/**
 * Sets the options for the SimpleComment component.
 * This function merges the provided options with the default options.
 * If an option is not provided, the default value is used.
 *
 * @param {Object} setupOptions - An object containing options for the SimpleComment component.
 * @param {string} setupOptions.discussionId - The ID of the discussion to be displayed by the SimpleComment component.
 * @param {string} setupOptions.title - The title of the discussion.
 * @param {HTMLElement} setupOptions.target - The HTML element in which the SimpleComment component should be rendered.
 */
window.setSimpleCommentOptions = setupOptions =>
  (options = { ...options, ...setupOptions })

/**
 * Sets the discussionId for the SimpleComment component.
 * This function is a shorthand for calling setSimpleCommentOptions with an object that has a discussionId property.
 *
 * @param {string} discussionId - The ID of the discussion to be displayed by the SimpleComment component.
 *
 * @example
 *
 * ```html
 * <!-- Include the SimpleComment script -->
 * <script type="module" src="simple-comment.js" defer></script>
 *
 * <!-- Set the discussionId -->
 * <script type="module">
 *   window.setSimpleCommentDiscussion("/blog/spring-festival/");
 * </script>
 * ```
 */
window.setSimpleCommentDiscussion = (discussionId: string) =>
  window.setSimpleCommentOptions({ discussionId })

const loadSimpleComment = (setupOptions: Options) => {
  const next = { ...options, ...setupOptions }
  const target =
    next.target ?? document.getElementById("simple-comment") ?? document.body
  if (mounted.has(target)) return

  // Host code can call back into loadSimpleComment during mount.
  mounted.add(target)
  try {
    if (!prepareApi(target, import.meta.url)) return
    simpleComment = mount(SimpleComment, {
      target,
      props: {
        discussionId: next.discussionId,
        title: next.title,
        webpage: currentWebpage(),
      },
    })
  } catch (error) {
    mounted.delete(target)
    throw error
  }
  options = next
}

window.loadSimpleComment = loadSimpleComment

const autoMount = () => {
  document.removeEventListener("DOMContentLoaded", autoMount)
  window.removeEventListener("load", autoMount)
  if (!options.cancel) loadSimpleComment(options)
}

// "interactive" spans both sides of DOMContentLoaded. A following module
// can still configure or cancel startup until that event begins.
const navigation = performance.getEntriesByType?.("navigation")[0] as
  | PerformanceNavigationTiming
  | undefined
if (
  document.readyState === "complete" ||
  navigation?.domContentLoadedEventStart
) {
  autoMount()
} else {
  document.addEventListener("DOMContentLoaded", autoMount)
  // Some pages have no navigation timing entry or a rounded zero timestamp.
  window.addEventListener("load", autoMount)
}

export default {
  simpleComment,
  setSimpleCommentOptions: window.setSimpleCommentOptions,
  setSimpleCommentDiscussion: window.setSimpleCommentDiscussion,
  loadSimpleComment: window.loadSimpleComment,
}
