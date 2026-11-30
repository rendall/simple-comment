const toggle = document.querySelector<HTMLButtonElement>("#discussion-layout")
const icon = document.querySelector<HTMLElement>("#discussion-layout-icon")
const label = document.querySelector<HTMLElement>("#discussion-layout-label")
const widget = document.querySelector<HTMLElement>("#simple-comment")

if (toggle && icon && label && widget) {
  toggle.addEventListener("click", () => {
    const expanded = widget.classList.toggle("showcase-expanded")
    label.textContent = expanded ? "Collapse discussion" : "Expand discussion"
    icon.textContent = expanded ? "◂" : "▾"
  })

  const updateDiscussionControls = () => {
    const list = widget.querySelector<HTMLElement>(
      ".simple-comment-discussion > ul.comment-replies.is-root"
    )
    toggle.hidden = !list
    if (!list) return

    list.id = "showcase-comment-list"
    list.tabIndex = 0
    list.setAttribute("aria-label", "Threaded discussion")
    if (list.previousElementSibling !== toggle) {
      list.before(toggle)
    }
  }

  new MutationObserver(updateDiscussionControls).observe(widget, {
    childList: true,
    subtree: true,
  })
  updateDiscussionControls()
}
