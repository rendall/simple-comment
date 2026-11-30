const toggle = document.querySelector<HTMLButtonElement>("#discussion-layout")
const widget = document.querySelector<HTMLElement>("#simple-comment")

if (toggle && widget) {
  toggle.addEventListener("click", () => {
    const expanded = widget.classList.toggle("showcase-expanded")
    toggle.setAttribute("aria-pressed", String(expanded))
    toggle.textContent = expanded ? "Restore scrolling discussion" : "Expand discussion"
  })

  const makeListFocusable = () => {
    const list = widget.querySelector<HTMLElement>(
      ".simple-comment-discussion > ul.comment-replies.is-root"
    )
    if (list && !list.hasAttribute("tabindex")) {
      list.tabIndex = 0
      list.setAttribute("aria-label", "Threaded discussion")
    }
  }

  new MutationObserver(makeListFocusable).observe(widget, {
    childList: true,
    subtree: true,
  })
  makeListFocusable()
}
