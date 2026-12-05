/**
 * Widget-scoped auth service for Simple Comment.
 *
 * This module owns the live auth machine/runtime instance and the auth API
 * side effects for a single mounted widget. It exposes the auth session state,
 * current user, auth request state, and auth request outcome as a single
 * shared boundary for auth-aware components.
 *
 * `Login.svelte` uses this service to submit login, signup, guest-login, and
 * logout commands while retaining ownership of form-local field state and
 * field-level validation UI. `CommentInput.svelte` and reply flows use this
 * service to request authentication and observe request-scoped outcomes
 * without depending on `Login.svelte` mount timing or component-mediated side
 * effects. `SelfDisplay.svelte` uses this service to read the authenticated
 * user and trigger logout.
 *
 * The auth session lifecycle vocabulary comes from `login.xstate.ts`, which
 * remains the source of truth for auth machine states and transitions. This
 * service interprets that machine, publishes readable session state derived
 * from it, and keeps request bookkeeping separate from machine lifecycle
 * state so callers can distinguish auth session status from the outcome of a
 * specific auth request.
 */
import type { Readable } from "svelte/store"
import { get, writable } from "svelte/store"
import { interpret } from "xstate"
import type { EventFrom, StateValueFrom } from "xstate"
import {
  createGuestSession,
  createUser,
  deleteAuth,
  postAuth,
  updateUser,
  getOneUser,
  verifySelf,
  verifyUser,
} from "../apiClient"
import {
  authPersistence,
  hasReusableGuestCredentials,
  type AuthPersistence,
  type StoredGuestIdentity,
} from "./auth-persistence"
import { loginMachine } from "./login.xstate"
import { error401BadCredentials, error404UserUnknown } from "./messages"
import {
  isGuestId,
  isValidResult,
  NEUTRAL_PUBLIC_NAME,
  validateDisplayName,
} from "./shared-utilities"
import type {
  Email,
  ServerResponse,
  ServerResponseError,
  User,
  UserId,
} from "./simple-comment-types"

type LoginMachineState = StateValueFrom<typeof loginMachine>
type SessionCommand = Extract<
  EventFrom<typeof loginMachine>,
  { type: "LOGIN" | "SIGNUP" | "GUEST" | "LOGOUT" }
>
type CommandRejection = "busy" | "unavailable"
type AuthOperation = Readonly<{ requestId?: string }>

type AuthRequestResult =
  | { requestId: string; rejection?: never }
  | { requestId?: never; rejection: CommandRejection }

export const authRejectionMessage = (rejection: CommandRejection) =>
  rejection === "busy"
    ? "Authentication is already in progress. Try again when it finishes."
    : "Authentication is unavailable for this submission. Try again."

export type AuthSessionState = LoginMachineState

export type AuthRuntimeSnapshot = {
  state: AuthSessionState
  nextEvents: string[]
  error?: ServerResponse | string
}

export type AuthRequestReason =
  | "comment-submit"
  | "reply-submit"
  | "manual-login"

export type AuthRequestState =
  | { status: "idle" }
  | {
      status: "pending"
      reason: AuthRequestReason
      requestId: string
    }

export type AuthOutcomeState =
  | { status: "none" }
  | {
      status: "localValidationError"
      message: string
      requestId: string
    }
  | {
      status: "remoteError"
      error: ServerResponse | string
      requestId: string
    }
  | {
      status: "success"
      user: User
      requestId: string
    }
  | {
      status: "cancelled"
      requestId: string
    }

type PendingAuthRequest = Extract<AuthRequestState, { status: "pending" }>
type ActiveAuthOutcome = Exclude<AuthOutcomeState, { status: "none" }>

export type LoginPayload = {
  userId: UserId
  password: string
}

export type SignupPayload = {
  userId: UserId
  password: string
  displayName: string
  email: Email
}

export type { StoredGuestIdentity } from "./auth-persistence"

export type GuestLoginPayload = {
  displayName: string
  email: Email
  nameEdited?: boolean
  storedGuest?: StoredGuestIdentity
}

export type ReportLocalValidationErrorInput = {
  message: string
  requestId: string
}

export type CreateAuthServiceOptions = {
  initialUser?: User
  persistence?: AuthPersistence
}

export type AuthService = {
  sessionState: Readable<AuthSessionState>
  currentUser: Readable<User | undefined>
  authRequest: Readable<AuthRequestState>
  authOutcome: Readable<AuthOutcomeState>
  authRuntimeSnapshot: Readable<AuthRuntimeSnapshot>
  init: () => Promise<CommandRejection | void>
  requestAuth: (reason: AuthRequestReason) => AuthRequestResult
  clearAuthOutcome: (requestId: string) => void
  cancelAuthRequest: (requestId: string) => void
  reportLocalValidationError: (input: ReportLocalValidationErrorInput) => void
  login: (
    payload: LoginPayload & AuthOperation
  ) => Promise<CommandRejection | void>
  signup: (
    payload: SignupPayload & AuthOperation
  ) => Promise<CommandRejection | void>
  loginGuest: (
    payload: GuestLoginPayload & AuthOperation
  ) => Promise<CommandRejection | void>
  updateDisplayName: (name: string) => Promise<void>
  logout: () => Promise<CommandRejection | void>
  destroy: () => void
}

export const createAuthService = (
  options: CreateAuthServiceOptions = {}
): AuthService => {
  const { initialUser, persistence = authPersistence } = options

  let requestSequence = 0
  let changingDraft = false
  let activeOperation: AuthOperation | undefined
  let started = false
  let destroyed = false
  const authRuntime = interpret(loginMachine)
  const initialLoginState = loginMachine.initialState.value

  if (typeof initialLoginState !== "string")
    throw new Error("Expected a flat login machine state")

  const sessionStateStore = writable<AuthSessionState>(
    initialUser ? "loggedIn" : (initialLoginState as AuthSessionState)
  )
  const currentUserStore = writable<User | undefined>(initialUser)
  const authRequestStore = writable<AuthRequestState>({ status: "idle" })
  const authOutcomeStore = writable<AuthOutcomeState>({ status: "none" })
  const authRuntimeSnapshotStore = writable<AuthRuntimeSnapshot>({
    state: initialLoginState as AuthSessionState,
    nextEvents: loginMachine.initialState.nextEvents ?? [],
    error: loginMachine.initialState.context?.error,
  })

  authRuntime.onTransition(state => {
    if (destroyed) return
    if (typeof state.value !== "string")
      throw new Error("Expected a flat login machine state")

    const sessionState = state.value as AuthSessionState

    sessionStateStore.set(sessionState)
    if (destroyed) return
    authRuntimeSnapshotStore.set({
      state: sessionState,
      nextEvents: state.nextEvents ?? [],
      error: state.context?.error,
    })
  })

  authRuntime.start(initialUser ? "loggedIn" : undefined)

  const operationEnded = Symbol("Authentication operation ended")

  const requireCurrent = (operation: AuthOperation) => {
    if (activeOperation !== operation) throw operationEnded
  }

  const runStep = async <Result>(
    operation: AuthOperation,
    request: () => Promise<Result>
  ): Promise<Result> => {
    requireCurrent(operation)
    const result = await request()
    requireCurrent(operation)
    return result
  }

  const verifyCurrentUser = (operation: AuthOperation, expectedId?: UserId) =>
    runStep(operation, () =>
      verifySelf(claim => {
        requireCurrent(operation)
        if (expectedId !== undefined && claim.user !== expectedId)
          throw new Error("Guest session did not match the expected identity")
      })
    )

  const send = (
    operation: AuthOperation,
    event: EventFrom<typeof loginMachine> | "SUCCESS" | "FIRST_VISIT"
  ) => {
    requireCurrent(operation)
    authRuntime.send(event)
  }

  const runOperation = async (
    command: SessionCommand | undefined,
    run: (operation: AuthOperation) => Promise<void>,
    requestId?: string
  ): Promise<CommandRejection | void> => {
    if (destroyed) return "unavailable"
    if (activeOperation || changingDraft) return "busy"
    const pending = getPendingRequest()
    if (requestId !== undefined && requestId !== pending?.requestId)
      return "unavailable"
    if (requestId === undefined && pending) return "busy"
    if (
      command ? !authRuntime.state.nextEvents.includes(command.type) : started
    )
      return "unavailable"

    const operation: AuthOperation = { requestId }
    activeOperation = operation
    started = true
    try {
      if (command) send(operation, command)
      requireCurrent(operation)
      await run(operation)
    } catch (error) {
      if (error !== operationEnded) throw error
    } finally {
      if (activeOperation === operation) activeOperation = undefined
    }
  }

  const getPendingRequest = (): PendingAuthRequest | undefined => {
    const activeRequest = get(authRequestStore)

    if (activeRequest.status !== "pending") return undefined
    return activeRequest
  }

  const requestAuth = (reason: AuthRequestReason): AuthRequestResult => {
    if (destroyed) return { rejection: "unavailable" }
    if (activeOperation || changingDraft || getPendingRequest())
      return { rejection: "busy" }
    if (!authRuntime.state.nextEvents.includes("LOGIN"))
      return { rejection: "unavailable" }

    const requestId = `auth-request-${++requestSequence}`
    // Clearing an old outcome can synchronously notify a subscriber.
    changingDraft = true
    try {
      authOutcomeStore.set({ status: "none" })
    } finally {
      changingDraft = false
    }
    if (destroyed) return { rejection: "unavailable" }
    authRequestStore.set({ status: "pending", reason, requestId })
    return { requestId }
  }

  const clearAuthOutcome = (requestId: string): void => {
    if (destroyed) return
    const outcome = get(authOutcomeStore)
    if (outcome.status !== "none" && outcome.requestId === requestId)
      authOutcomeStore.set({ status: "none" })
  }

  const finishDraft = (outcome: ActiveAuthOutcome): void => {
    if (
      destroyed ||
      changingDraft ||
      getPendingRequest()?.requestId !== outcome.requestId
    )
      return

    changingDraft = true
    try {
      authRequestStore.set({ status: "idle" })
      if (!destroyed) authOutcomeStore.set(outcome)
    } finally {
      changingDraft = false
    }
  }

  const cancelAuthRequest = (requestId: string): void => {
    finishDraft({ status: "cancelled", requestId })
  }

  const reportLocalValidationError = ({
    message,
    requestId,
  }: ReportLocalValidationErrorInput): void => {
    if (!activeOperation)
      finishDraft({ status: "localValidationError", message, requestId })
  }

  const publishVerifiedUser = (operation: AuthOperation, user: User) => {
    requireCurrent(operation)
    currentUserStore.set(user)
    requireCurrent(operation)
    persistence.saveStoredUser(user)
  }

  const completeSignIn = (operation: AuthOperation, user: User) => {
    publishVerifiedUser(operation, user)
    send(operation, "SUCCESS")
    if (operation.requestId !== undefined)
      finishDraft({ status: "success", user, requestId: operation.requestId })
  }

  const failSignIn = (operation: AuthOperation, error: unknown) => {
    requireCurrent(operation)
    currentUserStore.set(undefined)
    const outcomeError = error as ServerResponse | string
    send(operation, { type: "ERROR", error: outcomeError })
    if (operation.requestId !== undefined)
      finishDraft({
        status: "remoteError",
        error: outcomeError,
        requestId: operation.requestId,
      })
  }

  return {
    sessionState: {
      subscribe: sessionStateStore.subscribe,
    },
    currentUser: {
      subscribe: currentUserStore.subscribe,
    },
    authRequest: {
      subscribe: authRequestStore.subscribe,
    },
    authOutcome: {
      subscribe: authOutcomeStore.subscribe,
    },
    authRuntimeSnapshot: {
      subscribe: authRuntimeSnapshotStore.subscribe,
    },
    init: () =>
      runOperation(undefined, async operation => {
        if (initialUser !== undefined) {
          publishVerifiedUser(operation, initialUser)
          return
        }

        currentUserStore.set(undefined)

        try {
          const verifiedUser = await verifyCurrentUser(operation)
          completeSignIn(operation, verifiedUser)
        } catch (error) {
          requireCurrent(operation)

          const { status } = (error ?? {}) as { status?: number }

          if (status === 401) {
            if (
              !hasReusableGuestCredentials(
                persistence.loadStoredGuestIdentity()
              )
            ) {
              requireCurrent(operation)
              persistence.clearStoredUser()
            }
            send(operation, "FIRST_VISIT")
          } else failSignIn(operation, error)
        }
      }),
    requestAuth,
    clearAuthOutcome,
    cancelAuthRequest,
    reportLocalValidationError,
    login: ({ userId, password, requestId }) =>
      runOperation(
        { type: "LOGIN" },
        async operation => {
          currentUserStore.set(undefined)

          try {
            const authResponse = await runStep(operation, () =>
              postAuth(userId, password)
            )
            if (!authResponse.ok) throw authResponse

            send(operation, "SUCCESS")
            const verifiedUser = await verifyCurrentUser(operation)

            completeSignIn(operation, verifiedUser)
          } catch (error) {
            failSignIn(operation, error)
          }
        },
        requestId
      ),
    signup: ({ userId, password, displayName, email, requestId }) =>
      runOperation(
        { type: "SIGNUP" },
        async operation => {
          currentUserStore.set(undefined)

          try {
            const signupResponse = await runStep(operation, () =>
              createUser({ id: userId, name: displayName, email, password })
            )
            if (!signupResponse.ok) throw signupResponse

            // Advance from signingUp to loggingIn.
            send(operation, "SUCCESS")
            const authResponse = await runStep(operation, () =>
              postAuth(userId, password)
            )
            if (!authResponse.ok) throw authResponse

            // Advance from loggingIn to verifying.
            send(operation, "SUCCESS")
            const verifiedUser = await verifyCurrentUser(operation)

            completeSignIn(operation, verifiedUser)
          } catch (error) {
            failSignIn(operation, error)
          }
        },
        requestId
      ),
    loginGuest: ({ displayName, email, nameEdited, storedGuest, requestId }) =>
      runOperation(
        { type: "GUEST", guest: { name: displayName, email } },
        async operation => {
          currentUserStore.set(undefined)
          requireCurrent(operation)
          const guestIdentity =
            storedGuest ?? persistence.loadStoredGuestIdentity()

          const createNewGuest = async () => {
            const response = await runStep(operation, () =>
              createGuestSession({ name: displayName, email })
            )
            if (!response.ok) throw response
            const id = response.body?.id
            if (typeof id !== "string" || !isGuestId(id))
              throw new Error("Guest signup did not return a guest ID")
            return id
          }

          const reuseStoredGuest = async () => {
            if (!hasReusableGuestCredentials(guestIdentity)) return undefined

            const { id, challenge } = guestIdentity

            try {
              const authResponse = await runStep(operation, () =>
                postAuth(id, challenge)
              )
              if (!authResponse.ok) throw authResponse
            } catch (error) {
              const response = error as Partial<ServerResponseError> | null
              if (
                (response?.status === error401BadCredentials.statusCode &&
                  response.body === error401BadCredentials.body) ||
                (response?.status === error404UserUnknown.statusCode &&
                  response.body === error404UserUnknown.body)
              )
                return undefined
              throw error
            }

            const verifyResponse = await runStep(operation, verifyUser)
            if (!verifyResponse.ok) throw verifyResponse
            if (verifyResponse.body?.user !== id)
              throw new Error("Guest session did not match the saved identity")
            return id
          }

          try {
            const storedId = await reuseStoredGuest()
            if (!storedId) {
              const nameCheck = validateDisplayName(displayName)
              if (!isValidResult(nameCheck)) {
                failSignIn(operation, nameCheck.reason)
                return
              }
              if (nameEdited === false && displayName === NEUTRAL_PUBLIC_NAME) {
                failSignIn(
                  operation,
                  "Enter a display name to create a new guest account."
                )
                return
              }
            }
            const guestId = storedId ?? (await createNewGuest())

            const { name: storedName, email: storedEmail } = guestIdentity ?? {}

            const nameChanged = nameEdited ?? displayName !== storedName
            const emailChanged = email !== storedEmail

            if (storedId && (nameChanged || emailChanged)) {
              const updateResponse = await runStep(operation, () =>
                updateUser({
                  id: storedId,
                  ...(nameChanged && { name: displayName }),
                  ...(emailChanged && { email }),
                })
              )

              if (!updateResponse.ok) throw updateResponse
            }

            send(operation, "SUCCESS")

            const verifiedUser = await verifyCurrentUser(operation, guestId)
            if (
              verifiedUser?.id !== guestId ||
              !hasReusableGuestCredentials(verifiedUser)
            )
              throw new Error(
                "Guest profile did not match the expected identity"
              )

            completeSignIn(operation, verifiedUser)
          } catch (error) {
            failSignIn(operation, error)
          }
        },
        requestId
      ),
    updateDisplayName: async name => {
      const current = get(currentUserStore)
      if (!current || destroyed || activeOperation)
        throw new Error("The current profile is unavailable.")

      const isCurrent = () =>
        !destroyed && !activeOperation && get(currentUserStore) === current
      const result = await updateUser({ id: current.id, name })
      if (!isCurrent()) return
      if (!result.ok) throw new Error("Could not save your display name.")

      const profile = await getOneUser(current.id)
      if (!isCurrent()) return
      if (
        !profile.ok ||
        profile.body.id !== current.id ||
        !("email" in profile.body)
      )
        throw new Error("Could not refresh your profile.")

      currentUserStore.set(profile.body)
      if (
        !destroyed &&
        !activeOperation &&
        get(currentUserStore) === profile.body
      )
        persistence.saveStoredUser(profile.body)
    },
    logout: () =>
      runOperation({ type: "LOGOUT" }, async operation => {
        try {
          const logoutResponse = await runStep(operation, deleteAuth)
          if (!logoutResponse.ok) throw logoutResponse

          requireCurrent(operation)
          currentUserStore.set(undefined)
          requireCurrent(operation)
          persistence.clearStoredUser()
          send(operation, "SUCCESS")
        } catch (error) {
          send(operation, {
            type: "ERROR",
            error: error as ServerResponse | string,
          })
        }
      }),
    destroy: () => {
      if (destroyed) return
      destroyed = true
      activeOperation = undefined
      authRuntime.stop()
    },
  }
}
