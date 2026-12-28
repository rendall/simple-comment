import { createMachine } from "xstate"

// Only answers and the result of an explicit check advance the conversation.
// The initial path lookup and website access can finish on any screen.
const installation = {
  on: { VISIBLE: "checking", MISSING: "help", START_OVER: "observe" },
}
const find = {
  on: { VISIBLE: "checking", CODE: "update", START_OVER: "observe" },
}

export const connectionGuide = createMachine({
  id: "connection",
  predictableActionArguments: true,
  initial: "address",
  on: { CHANGE: ".address", ACCESS_LOST: ".install" },
  states: {
    address: { on: { CONTINUE: "observe", MANUAL: "install" } },
    observe: {
      on: { VISIBLE: "checking", MISSING: "added", PLANNED: "install" },
    },
    added: {
      on: { YES: "help", NO: "install", UNSURE: "inspect", BACK: "observe" },
    },
    inspect: { on: { YES: "help", NO: "install", BACK: "added" } },
    help: {
      on: { VISIBLE: "checking", CODE: "update", BACK: "added" },
    },
    install: installation,
    update: installation,
    checking: {
      on: { FOUND: "compare", ABSENT: "missing", UNAVAILABLE: "unknown" },
    },
    compare: { on: { DIFFERENT: "find", START_OVER: "observe" } },
    find,
    missing: find,
    unknown: find,
  },
})
