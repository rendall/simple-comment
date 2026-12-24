import { cleanup } from "@testing-library/svelte"
import "@testing-library/jest-dom/vitest"
import { afterEach, beforeEach } from "vitest"

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// jsdom has dialog elements but no modal top layer. Exercise native
// keyboard containment and Escape in the built browser checks.
HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true
}
