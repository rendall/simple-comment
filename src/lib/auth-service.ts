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
  createGuestUser,
  createUser,
  deleteAuth,
  getGuestToken,
  postAuth,
  updateUser,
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
type AuthOperation = object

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
  storedGuest?: StoredGuestIdentity
}

export type ReportLocalValidationErrorInput = {
  message: string
  requestId?: string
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
  requestAuth: (reason: AuthRequestReason) => { requestId: string }
  clearAuthOutcome: (requestId?: string) => void
  cancelAuthRequest: (requestId?: string) => void
  reportLocalValidationError: (input: ReportLocalValidationErrorInput) => void
  login: (payload: LoginPayload) => Promise<CommandRejection | void>
  signup: (payload: SignupPayload) => Promise<CommandRejection | void>
  loginGuest: (payload: GuestLoginPayload) => Promise<CommandRejection | void>
  logout: () => Promise<CommandRejection | void>
  destroy: () => void
}

const matchesRequestId = (
  value: { requestId: string },
  requestId?: string
): boolean => requestId === undefined || value.requestId === requestId

export const createAuthService = (
  options: CreateAuthServiceOptions = {}
): AuthService => {
  const { initialUser, persistence = authPersistence } = options

  let requestSequence = 0
  let activeOperation: AuthOperation | undefined
  let started = false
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
    if (typeof state.value !== "string")
      throw new Error("Expected a flat login machine state")

    const sessionState = state.value as AuthSessionState

    sessionStateStore.set(sessionState)
    authRuntimeSnapshotStore.set({
      state: sessionState,
      nextEvents: state.nextEvents ?? [],
      error: state.context?.error,
    })
  })

  authRuntime.start(initialUser ? "loggedIn" : undefined)

  const runOperation = async (
    command: SessionCommand | undefined,
    run: (operation: AuthOperation) => Promise<void>
  ): Promise<CommandRejection | void> => {
    if (activeOperation) return "busy"
    if (
      command ? !authRuntime.state.nextEvents.includes(command.type) : started
    )
      return "unavailable"

    const operation: AuthOperation = {}
    activeOperation = operation
    started = true
    try {
      if (command) authRuntime.send(command)
      await run(operation)
    } finally {
      if (activeOperation === operation) activeOperation = undefined
    }
  }

  const getPendingRequest = (): PendingAuthRequest | undefined => {
    const activeRequest = get(authRequestStore)

    if (activeRequest.status !== "pending") return undefined
    return activeRequest
  }

  const getActiveOutcome = (): ActiveAuthOutcome | undefined => {
    const activeOutcome = get(authOutcomeStore)

    if (activeOutcome.status === "none") return undefined
    return activeOutcome
  }

  const requestAuth = (reason: AuthRequestReason): { requestId: string } => {
    requestSequence += 1

    const requestId = `auth-request-${requestSequence}`

    authOutcomeStore.set({ status: "none" })
    authRequestStore.set({
      status: "pending",
      reason,
      requestId,
    })

    return { requestId }
  }

  const clearAuthOutcome = (requestId?: string): void => {
    const activeOutcome = getActiveOutcome()

    if (activeOutcome && !matchesRequestId(activeOutcome, requestId)) return
    authOutcomeStore.set({ status: "none" })
  }

  const cancelAuthRequest = (requestId?: string): void => {
    const activeRequest = getPendingRequest()

    if (!activeRequest || !matchesRequestId(activeRequest, requestId)) return

    authRequestStore.set({ status: "idle" })
    authOutcomeStore.set({
      status: "cancelled",
      requestId: activeRequest.requestId,
    })
  }

  const reportLocalValidationError = ({
    message,
    requestId,
  }: ReportLocalValidationErrorInput): void => {
    const activeRequest = getPendingRequest()

    if (!activeRequest || !matchesRequestId(activeRequest, requestId)) return

    authRequestStore.set({ status: "idle" })
    authOutcomeStore.set({
      status: "localValidationError",
      message,
      requestId: activeRequest.requestId,
    })
  }

  const completePendingAuthSuccess = (user: User): void => {
    const activeRequest = getPendingRequest()

    if (!activeRequest) return

    authRequestStore.set({ status: "idle" })
    authOutcomeStore.set({
      status: "success",
      user,
      requestId: activeRequest.requestId,
    })
  }

  const completePendingAuthRemoteError = (
    error: ServerResponse | string
  ): void => {
    const activeRequest = getPendingRequest()

    if (!activeRequest) return

    authRequestStore.set({ status: "idle" })
    authOutcomeStore.set({
      status: "remoteError",
      error,
      requestId: activeRequest.requestId,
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
      runOperation(undefined, async () => {
        if (initialUser !== undefined) {
          currentUserStore.set(initialUser)
          persistence.saveStoredUser(initialUser)
          return
        }

        currentUserStore.set(undefined)

        try {
          const verifiedUser = await verifySelf()

          currentUserStore.set(verifiedUser)
          persistence.saveStoredUser(verifiedUser)
          authRuntime.send("SUCCESS")
        } catch (error) {
          currentUserStore.set(undefined)

          const { status } = (error ?? {}) as { status?: number }

          if (status === 401) {
            if (
              !hasReusableGuestCredentials(
                persistence.loadStoredGuestIdentity()
              )
            )
              persistence.clearStoredUser()
            authRuntime.send("FIRST_VISIT")
          } else
            authRuntime.send({
              type: "ERROR",
              error: error as ServerResponse | string,
            })
        }
      }),
    requestAuth,
    clearAuthOutcome,
    cancelAuthRequest,
    reportLocalValidationError,
    login: ({ userId, password }) =>
      runOperation({ type: "LOGIN" }, async () => {
        currentUserStore.set(undefined)

        try {
          const authResponse = await postAuth(userId, password)

          if (!authResponse.ok) {
            authRuntime.send({ type: "ERROR", error: authResponse })
            completePendingAuthRemoteError(authResponse)
            return
          }

          authRuntime.send("SUCCESS")

          const verifiedUser = await verifySelf()

          currentUserStore.set(verifiedUser)
          persistence.saveStoredUser(verifiedUser)
          authRuntime.send("SUCCESS")
          completePendingAuthSuccess(verifiedUser)
        } catch (error) {
          currentUserStore.set(undefined)
          authRuntime.send({
            type: "ERROR",
            error: error as ServerResponse | string,
          })
          completePendingAuthRemoteError(error as ServerResponse | string)
        }
      }),
    signup: ({ userId, password, displayName, email }) =>
      runOperation({ type: "SIGNUP" }, async () => {
        currentUserStore.set(undefined)

        try {
          const signupResponse = await createUser({
            id: userId,
            name: displayName,
            email,
            password,
          })

          if (!signupResponse.ok) {
            authRuntime.send({ type: "ERROR", error: signupResponse })
            completePendingAuthRemoteError(signupResponse)
            return
          }

          // TODO: SUCCESS means different things here; consider clearer event names.
          // Account creation succeeded; advance from signingUp to loggingIn.
          authRuntime.send("SUCCESS")
          const authResponse = await postAuth(userId, password)

          if (!authResponse.ok) {
            authRuntime.send({ type: "ERROR", error: authResponse })
            completePendingAuthRemoteError(authResponse)
            return
          }

          // Authentication succeeded; advance from loggingIn to verifying.
          authRuntime.send("SUCCESS")

          const verifiedUser = await verifySelf()

          currentUserStore.set(verifiedUser)
          persistence.saveStoredUser(verifiedUser)
          // User verification succeeded; advance from verifying to loggedIn.
          authRuntime.send("SUCCESS")
          completePendingAuthSuccess(verifiedUser)
        } catch (error) {
          currentUserStore.set(undefined)
          authRuntime.send({
            type: "ERROR",
            error: error as ServerResponse | string,
          })
          completePendingAuthRemoteError(error as ServerResponse | string)
        }
      }),
    loginGuest: ({ displayName, email, storedGuest }) =>
      runOperation(
        { type: "GUEST", guest: { name: displayName, email } },
        async () => {
          currentUserStore.set(undefined)
          const guestIdentity =
            storedGuest ?? persistence.loadStoredGuestIdentity()

          const createNewGuest = async (): Promise<void> => {
            const guestTokenResponse = await getGuestToken()

            if (!guestTokenResponse.ok) throw guestTokenResponse

            const tokenClaimResponse = await verifyUser()

            if (!tokenClaimResponse.ok) throw tokenClaimResponse

            const createGuestResponse = await createGuestUser({
              id: tokenClaimResponse.body.user,
              name: displayName,
              email,
            })

            if (!createGuestResponse.ok) throw createGuestResponse
          }

          const reuseStoredGuest = async (): Promise<boolean> => {
            if (!hasReusableGuestCredentials(guestIdentity)) return false

            const { id, challenge } = guestIdentity

            try {
              const authResponse = await postAuth(id, challenge)
              if (!authResponse.ok) throw authResponse
            } catch (error) {
              const response = error as Partial<ServerResponseError> | null
              if (
                (response?.status === error401BadCredentials.statusCode &&
                  response.body === error401BadCredentials.body) ||
                (response?.status === error404UserUnknown.statusCode &&
                  response.body === error404UserUnknown.body)
              )
                return false
              throw error
            }

            const verifyResponse = await verifyUser()
            if (!verifyResponse.ok) throw verifyResponse
            if (verifyResponse.body?.user !== id)
              throw new Error("Guest session did not match the saved identity")
            return true
          }

          try {
            const reusedStoredGuest = await reuseStoredGuest()

            if (!reusedStoredGuest) await createNewGuest()

            const {
              id,
              name: storedName,
              email: storedEmail,
            } = guestIdentity ?? {}

            const shouldUpdateStoredGuest =
              reusedStoredGuest &&
              id &&
              (displayName !== storedName || email !== storedEmail)

            if (shouldUpdateStoredGuest) {
              const updateResponse = await updateUser({
                id,
                name: displayName,
                email,
              })

              if (!updateResponse.ok) throw updateResponse
            }

            authRuntime.send("SUCCESS")

            const verifiedUser = await verifySelf()
            if (reusedStoredGuest && verifiedUser?.id !== id)
              throw new Error("Guest profile did not match the saved identity")

            currentUserStore.set(verifiedUser)
            persistence.saveStoredUser(verifiedUser)
            authRuntime.send("SUCCESS")
            completePendingAuthSuccess(verifiedUser)
          } catch (error) {
            currentUserStore.set(undefined)
            authRuntime.send({
              type: "ERROR",
              error: error as ServerResponse | string,
            })
            completePendingAuthRemoteError(error as ServerResponse | string)
          }
        }
      ),
    logout: () =>
      runOperation({ type: "LOGOUT" }, async () => {
        try {
          const logoutResponse = await deleteAuth()

          if (!logoutResponse.ok) {
            authRuntime.send({ type: "ERROR", error: logoutResponse })
            return
          }

          currentUserStore.set(undefined)
          persistence.clearStoredUser()
          authRuntime.send("SUCCESS")
        } catch (error) {
          authRuntime.send({
            type: "ERROR",
            error: error as ServerResponse | string,
          })
        }
      }),
    destroy: () => {
      authRuntime.stop()
    },
  }
}
