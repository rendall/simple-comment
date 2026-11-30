const toggle = document.querySelector<HTMLButtonElement>("#discussion-layout")
const icon = document.querySelector<HTMLElement>("#discussion-layout-icon")
const label = document.querySelector<HTMLElement>("#discussion-layout-label")
const widget = document.querySelector<HTMLElement>("#simple-comment")

if (toggle && icon && label && widget) {
  let list: HTMLElement | null = null

  const updateToggleVisibility = () => {
    const showToggle =
      list !== null &&
      (widget.classList.contains("showcase-expanded") ||
        list.scrollHeight > list.clientHeight)
    const restoreFocus = !showToggle && document.activeElement === toggle

    toggle.hidden = !showToggle
    if (restoreFocus) list?.focus()
  }

  const listResizeObserver = new ResizeObserver(updateToggleVisibility)

  toggle.addEventListener("click", () => {
    const expanded = widget.classList.toggle("showcase-expanded")
    label.textContent = expanded ? "Collapse discussion" : "Expand discussion"
    icon.textContent = expanded ? "◂" : "▾"
    updateToggleVisibility()
  })

  const updateDiscussionControls = () => {
    const nextList = widget.querySelector<HTMLElement>(
      ".simple-comment-discussion > ul.comment-replies.is-root"
    )
    if (nextList !== list) {
      listResizeObserver.disconnect()
      list = nextList

      if (list) {
        list.id = "showcase-comment-list"
        list.tabIndex = 0
        list.setAttribute("aria-label", "Threaded discussion")
        listResizeObserver.observe(list)
      }
    }

    if (list && list.previousElementSibling !== toggle) {
      list.before(toggle)
    }
    updateToggleVisibility()
  }

  new MutationObserver(updateDiscussionControls).observe(widget, {
    childList: true,
    subtree: true,
  })
  updateDiscussionControls()
}
