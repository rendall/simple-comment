import { assign, createMachine } from "xstate"

type Navigation = { type: string; hasPage?: boolean; from?: string }
type Guide = { returnTo: string }

const known = (_: Guide, event: Navigation) => !!event.hasPage
const check = [{ target: "observe", cond: known }, { target: "address" }]
const assistant = [
  { target: "assistant", cond: known },
  { target: "assistantAddress" },
]

// Reports and the picker are short detours. Switching report destination
// should still return to the original symptom, not the other draft.
const remember = assign<Guide, Navigation>({
  returnTo: (_, event) => event.from ?? "options",
})
const back = [
  "options",
  "assistant",
  "manual",
  "code",
  "observe",
  "access",
  "success",
  "error",
  "missing",
  "other",
  "compare",
].map(target => ({ target, cond: (guide: Guide) => guide.returnTo === target }))
const help = {
  REPORT: { target: "report", actions: remember },
  MESSAGE: { target: "message", actions: remember },
}
const choose = { target: "choose", actions: remember }
const install = { CHECK_PAGE: check, CHOOSE: choose }
const recheck = { OBSERVE: "observe", RETRY_PAGE: "observe" }

// Only the owner's actions change screens. Access, lookup and creation
// status belong to the relevant view and never answer a question.
export const connectionGuide = createMachine<Guide, Navigation>({
  id: "connection",
  predictableActionArguments: true,
  initial: "options",
  context: { returnTo: "options" },
  on: { OPTIONS: ".options", ACCESS_LOST: ".options" },
  states: {
    options: {
      on: { ...install, ASSISTANT: assistant, MANUAL: "manual", CODE: "code" },
    },
    address: { on: { CONTINUE: "observe", SKIP: "options" } },
    assistantAddress: { on: { CONTINUE: "assistant", SKIP: "assistant" } },
    assistant: {
      on: { ...install, EDIT_ASSISTANT: "assistantAddress", ACCESS: "access" },
    },
    manual: { on: { ...install, BUILDER: "builder" } },
    builder: {
      on: {
        CHECK_PAGE: check,
        CODE: "code",
        ASSISTANT: assistant,
        MANUAL: "manual",
      },
    },
    code: { on: { ...install, MANUAL: "manual" } },
    observe: {
      on: {
        VISIBLE: "success",
        ERROR: "error",
        MISSING: "missing",
        OTHER: "other",
        CHANGE: "address",
        ACCESS: "access",
        CHOOSE: choose,
        ...help,
      },
    },
    success: {
      on: {
        COMPARE: "compare",
        ACCESS: "access",
        CHOOSE: choose,
        ERROR: "error",
        ...recheck,
        ...help,
      },
    },
    error: { on: { ...recheck, ...help, CHOOSE: choose, ACCESS: "access" } },
    missing: {
      on: { ...recheck, ...help, STILL_MISSING: "other", FOUND_CODE: "other" },
    },
    other: {
      on: {
        ...recheck,
        ...help,
        BUILDER: "builder",
        COMPARE: "compare",
        CODE: "code",
      },
    },
    access: {
      on: {
        ...help,
        ...recheck,
        CHANGE: "address",
        CODE: "code",
        CHOOSE: choose,
      },
    },
    choose: { on: { CODE: "code", BACK: back } },
    compare: {
      on: {
        ...recheck,
        ...help,
        CHOOSE: choose,
        BROWSE: choose,
        CODE: "code",
        CHANGE: "address",
      },
    },
    report: { on: { BACK: back, MESSAGE: "message", RETRY_PAGE: "observe" } },
    message: { on: { BACK: back, REPORT: "report", RETRY_PAGE: "observe" } },
  },
})
