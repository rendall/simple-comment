<script lang="ts">
  import { fly } from "svelte/transition"
  import type {
    ServerResponse,
    User,
    UserId,
    ValidationResult,
  } from "../lib/simple-comment-types"
  import { LoginTab } from "../lib/simple-comment-types"
  import { getOneUser } from "../apiClient"
  import {
    debounceFunc,
    validatePassword,
    formatUserId,
  } from "../frontend-utilities"
  import InputField from "./low-level/InputField.svelte"
  import {
    isGuestId,
    isValidResult,
    joinValidations,
    REGISTERED_HANDLE_GUIDANCE,
    validateDisplayName,
    validateEmail,
    validateRegisteredHandle,
  } from "../lib/shared-utilities"
  import { onDestroy, onMount } from "svelte"
  import PasswordInput from "./low-level/PasswordInput.svelte"
  import PasswordTwinInput from "./low-level/PasswordTwinInput.svelte"
  import Avatar from "./low-level/Avatar.svelte"
  import { authRejectionMessage } from "../lib/auth-service"
  import type {
    AuthRequestState,
    AuthRuntimeSnapshot,
    AuthService,
  } from "../lib/auth-service"
  import { loadStoredUser } from "../lib/auth-persistence"

  const DISPLAY_NAME_HELPER_TEXT = "This is the name that others will see"
  const USER_EMAIL_HELPER_TEXT =
    "Used only for verification and approved notifications. We never show or share your email."

  export let currentUser: User | undefined
  export let authService: AuthService
  export let selectedTab: LoginTab = LoginTab.guest

  type PendingAuthRequest = Extract<AuthRequestState, { status: "pending" }>

  let self: User | undefined = currentUser
  let isError = false
  let isLoaded = false // Hide the component until isLoaded is true

  let statusMessage = ""
  let offerLogin = false
  let loginTabButton: HTMLButtonElement

  let displayName = ""
  let displayNameHelperText = DISPLAY_NAME_HELPER_TEXT
  let displayNameStatus: "error" | "success" | undefined = undefined

  let userEmail = ""
  let userEmailHelperText = USER_EMAIL_HELPER_TEXT

  let userEmailStatus: "error" | "success" | undefined = undefined

  let userId = ""
  let userIdHelperText = REGISTERED_HANDLE_GUIDANCE
  let userIdStatus: "error" | "success" | undefined = undefined
  let userIdManuallyChanged = false

  let loginUserIdHelperText = " "

  let userPassword = ""
  let userPasswordConfirm = ""
  let isPasswordView = true

  let userPasswordMessage: string | undefined = undefined
  let userPasswordStatus: "error" | "success" | undefined = undefined

  let selectedIndex: LoginTab = isNaN(
    parseInt(localStorage.getItem("simple_comment_login_tab") ?? "")
  )
    ? LoginTab.guest
    : (parseInt(
        localStorage.getItem("simple_comment_login_tab") ?? ""
      ) as LoginTab)

  let handleCheckVersion = 0
  let handledAuthRequestId: string | undefined = undefined

  const updateStatusDisplay = (message = "", error = false) => {
    offerLogin = false
    statusMessage = message
    isError = error
  }

  const reportLocalError = (message: string) =>
    updateStatusDisplay(message, true)

  const reportPendingAuthValidationError = (message: string, requestId?: string) => {
    if (requestId) authService.reportLocalValidationError({ message, requestId })
  }

  const onGuestClick = async (e: Event) => {
    e.preventDefault()
    await submitGuestLogin()
  }

  const onLoginClick = async (e: Event) => {
    e.preventDefault()
    await submitLogin()
  }

  const onSignupClick = async (e: Event) => {
    e.preventDefault()
    await submitSignup()
  }

  const submitLogin = async (requestId?: string) => {
    updateStatusDisplay()

    const result = checkLoginValid()

    if (!isValidResult(result)) {
      reportLocalError(result.reason)
      reportPendingAuthValidationError(result.reason, requestId)
      return
    }

    const rejection = await authService.login({
      userId,
      password: userPassword,
      ...(requestId && { requestId }),
    })
    if (rejection && !requestId) reportLocalError(authRejectionMessage(rejection))
  }

  const submitSignup = async (requestId?: string) => {
    updateStatusDisplay()

    const result = joinValidations([
      checkDisplayNameValid(),
      checkUserIdValid(),
      checkUserEmailValid(),
      checkPasswordValid(),
      checkPasswordsMatch(),
    ])

    if (!isValidResult(result)) {
      reportLocalError(result.reason)
      reportPendingAuthValidationError(result.reason, requestId)
      return
    }

    const rejection = await authService.signup({
      userId,
      password: userPassword,
      displayName,
      email: userEmail,
      ...(requestId && { requestId }),
    })
    if (rejection && !requestId) reportLocalError(authRejectionMessage(rejection))
  }

  const submitGuestLogin = async (requestId?: string) => {
    updateStatusDisplay()

    const guestValidationResult = joinValidations([
      checkDisplayNameValid(),
      checkUserEmailValid(),
    ])

    if (!isValidResult(guestValidationResult)) {
      reportLocalError(guestValidationResult.reason)
      reportPendingAuthValidationError(guestValidationResult.reason, requestId)
      return
    }

    const rejection = await authService.loginGuest({
      displayName,
      email: userEmail,
      ...(requestId && { requestId }),
    })
    if (rejection && !requestId) reportLocalError(authRejectionMessage(rejection))
  }

  const handleAuthRuntimeSnapshot = ({ state, error }: AuthRuntimeSnapshot) => {
    isLoaded =
      isLoaded ||
      (["loggedIn", "loggedOut", "error"] as string[]).includes(state)

    switch (state) {
      case "loggedIn":
        updateStatusDisplay()
        break

      case "loggedOut":
        updateStatusDisplay()
        self = undefined
        break

      case "error":
        errorStateHandler(error)
        break

      default:
        updateStatusDisplay()
        break
    }
  }

  const handleAuthCurrentUser = (user: User | undefined) => {
    self = user
  }

  const submitSelectedAuthRequest = async ({
    requestId,
  }: PendingAuthRequest) => {
    if (handledAuthRequestId === requestId) return

    handledAuthRequestId = requestId

    switch (selectedIndex) {
      case LoginTab.guest:
        await submitGuestLogin(requestId)
        break

      case LoginTab.signup:
        await submitSignup(requestId)
        break

      case LoginTab.login:
        await submitLogin(requestId)
        break

      default: {
        const message = `Unknown selectedTabIndex ${selectedIndex}`
        reportLocalError(message)
        reportPendingAuthValidationError(message, requestId)
      }
    }
  }

  const handleAuthRequest = (authRequest: AuthRequestState) => {
    if (authRequest.status === "idle") {
      handledAuthRequestId = undefined
      return
    }

    submitSelectedAuthRequest(authRequest)
  }

  let unsubscribeAuthRuntimeSnapshot = () => undefined
  let unsubscribeAuthCurrentUser = () => undefined
  let unsubscribeAuthRequest = () => undefined

  const hydrateStoredUserFields = () => {
    const storedUser = loadStoredUser()

    if (!storedUser) return

    const { id, name, email } = storedUser

    if (id && !isGuestId(id)) userId = id
    if (name) displayName = name
    if (email) userEmail = email
  }

  const errorStateHandler = (error?: ServerResponse | string) => {
    updateStatusDisplay()

    if (!error) {
      updateStatusDisplay(
        "Apologies. An unknown error occurred. Please reload the page and try again. If the error persists, contact the site administrator",
        true
      )
      console.error("Unknown error")
      console.trace()
    } else if (typeof error === "string") {
      updateStatusDisplay(error, true)
    } else {
      const { status, statusText, ok, body } = error as ServerResponse
      if (ok) console.warn("Error handler caught an OK response", error)

      const reserved = status === 403 && body === "Cannot modify root credentials"
      const taken = status === 409 &&
        (body === "UserId exists" || body === `UserId '${userId}' exists`)
      if (reserved || taken) {
        updateStatusDisplay(
          reserved
            ? "This user handle is reserved. If you already have an account, select Login instead. Otherwise, choose another handle."
            : "This handle is already taken. If it’s yours, switch to Login without retyping your handle or password. Otherwise, choose another handle.",
          true
        )
        // The server's decision supersedes any pending availability check.
        handleCheckVersion++
        userIdHelperText = REGISTERED_HANDLE_GUIDANCE
        userIdStatus = undefined
        offerLogin = true
        return
      }

      const errorMessages = [
        [
          401,
          "Policy violation: no authentication and canPublicCreateUser is false",
          "Sorry, new user registration is currently closed. Please contact the site administrator for assistance.",
        ],
        [
          401,
          "Bad credentials",
          "Oops! The password you entered is incorrect. Please try again. If you've forgotten your password, you can reset it.",
        ],
        [
          404,
          "Unknown user",
          "It seems we couldn't find an account associated with the provided user id. Please double-check your input for any typos. If you don't have an account yet, feel free to create one. We'd love to have you join our community!",
        ],
        [
          404,
          "Authenticating user is unknown",
          "It seems there's an issue with your current session. Please log out and log back in again. If the problem persists, contact the site administrator for assistance.",
        ],
        [
          undefined,
          undefined,
          "Unknown error. Possibly the comment server is unreachable. Try reloading.",
        ],
      ]

      const messageTuple = errorMessages.find(
        ([_code, text, _friendly]) => text === body
      )
      if (messageTuple) {
        const [code, _text, friendly] = messageTuple as [number, string, string]
        if (code !== status)
          console.warn(
            `Error response code ${status} does not match error message code ${code}`
          )
        updateStatusDisplay(friendly, true)
      } else updateStatusDisplay(`${status}:${statusText} ${body}`, true)
    }
    // send("RESET")
  }

  const checkUserIdExists = async (id: UserId, version: number) => {
    if (version !== handleCheckVersion || id !== userId) return

    const exists = await getOneUser(id).then(
      () => true,
      () => false
    )
    if (version !== handleCheckVersion || id !== userId) return

    userIdHelperText = exists
      ? `The handle '${id}' is already taken. Please try another one.`
      : "This handle is available."
    userIdStatus = exists ? "error" : "success"
  }

  const checkUserIdExists_debounced = debounceFunc(checkUserIdExists, 400)

  const checkUserIdValid = () => {
    const result = validateRegisteredHandle(userId)

    if (isValidResult(result)) {
      userIdHelperText = REGISTERED_HANDLE_GUIDANCE
      userIdStatus = undefined
    } else {
      userIdStatus = "error"
      userIdHelperText = result.reason
    }

    return result
  }

  const checkSignupHandle = () => {
    if (offerLogin) updateStatusDisplay()
    const version = ++handleCheckVersion
    if (checkUserIdValid().isValid) checkUserIdExists_debounced(userId, version)
  }

  const checkLoginValid = (): ValidationResult => {
    const userIdResult: ValidationResult =
      userId && userId.length
        ? { isValid: true }
        : { isValid: false, reason: "User handle is required." }

    if (isValidResult(userIdResult)) {
      loginUserIdHelperText = "   "
      userIdStatus = "success"
    } else {
      loginUserIdHelperText = userIdResult.reason
      userIdStatus = "error"
    }

    const userPasswordResult: ValidationResult =
      userPassword && userPassword.length
        ? { isValid: true }
        : { isValid: false, reason: "Password is required." }
    if (isValidResult(userPasswordResult)) {
      userPasswordMessage = "   "
      userPasswordStatus = "success"
    } else {
      userPasswordMessage = userPasswordResult.reason
      userPasswordStatus = "error"
    }

    const result = joinValidations([userIdResult, userPasswordResult])
    return result
  }

  const checkDisplayNameValid = (): ValidationResult => {
    const result = validateDisplayName(displayName)
    if (isValidResult(result)) {
      displayNameHelperText = "     "
      displayNameStatus = "success"
    } else {
      displayNameHelperText = result.reason
      displayNameStatus = "error"
    }
    return result
  }
  const checkDisplayName_debounced = debounceFunc(checkDisplayNameValid, 250)

  const onSignupDisplayNameInput = () => {
    if (displayName.length <= 3)
      displayNameHelperText = DISPLAY_NAME_HELPER_TEXT
    displayNameHelperText = "..."
    displayNameStatus = undefined
    checkDisplayName_debounced()
    if (!userIdManuallyChanged && displayName.length > 3) {
      const formattedUserId = formatUserId(displayName)
      if (formattedUserId === userId) return
      userId = formattedUserId
      checkSignupHandle()
    }
  }
  const onGuestDisplayNameInput = () => {
    displayNameHelperText = "..."
    displayNameStatus = undefined
    checkDisplayName_debounced()
  }

  const checkUserEmailValid = (): ValidationResult => {
    const result = validateEmail(userEmail)
    if (isValidResult(result)) {
      userEmailHelperText = " "
      userEmailStatus = "success"
      return { isValid: true }
    } else {
      userEmailStatus = "error"
      userEmailHelperText = result.reason
      return result
    }
  }

  const checkUserEmailValid_debounced = debounceFunc(checkUserEmailValid, 1000)

  const onUserEmailInput = () => {
    userEmailStatus = undefined
    if (userEmail.length <= 5) {
      userEmailHelperText = USER_EMAIL_HELPER_TEXT
      return
    }
    userEmailHelperText = "..."
    checkUserEmailValid_debounced()
  }

  const onUserIdInput = () => {
    userIdManuallyChanged = true
    checkSignupHandle()
  }

  const onUserIdBlur = () => {
    if (!userIdStatus) checkUserIdValid()
  }

  const checkPasswordValid = () => {
    const result = validatePassword(userPassword)

    if (isValidResult(result)) {
      userPasswordMessage = "..."
      userPasswordStatus = undefined
    } else {
      userPasswordStatus = "error"
      userPasswordMessage = result.reason
    }

    return result
  }

  const checkPasswordsMatch = (): ValidationResult => {
    if (!isPasswordView) return { isValid: true }
    if (userPasswordConfirm.length === 0)
      return {
        isValid: false,
        reason:
          "Confirm the password by re-entering it into the 'Confirm password' field below.",
      }
    if (userPasswordConfirm !== userPassword)
      return { isValid: false, reason: "The passwords do not match." }
    return { isValid: true }
  }

  const checkPasswordValid_debounced = debounceFunc(() => {
    if (selectedIndex === LoginTab.signup) checkPasswordValid()
  }, 500)
  const handleSignupPasswordInput = () => checkPasswordValid_debounced()

  const onTabClick = (tab: LoginTab) => e => {
    e.preventDefault()
    updateStatusDisplay()
    if (selectedIndex === LoginTab.signup && tab !== LoginTab.signup) {
      // Ignore late availability results and leave signup validation behind.
      handleCheckVersion++
      userIdStatus = undefined
      userPasswordStatus = undefined
      userPasswordMessage = undefined
    }
    selectedIndex = tab
    localStorage.setItem("simple_comment_login_tab", selectedIndex.toString())
    switch (selectedIndex) {
      case LoginTab.signup: {
        const hasDisplayName = displayName && displayName.trim().length > 0
        if (hasDisplayName && !userId && !userIdManuallyChanged) {
          userId = formatUserId(displayName)
        }
        if (userId || userIdManuallyChanged) checkSignupHandle()
        break
      }

      default:
        break
    }
  }

  const switchToLogin = (event: MouseEvent) => {
    onTabClick(LoginTab.login)(event)
    loginTabButton.focus()
  }

  onMount(() => {
    self = currentUser
    hydrateStoredUserFields()
    unsubscribeAuthRuntimeSnapshot = authService.authRuntimeSnapshot.subscribe(
      handleAuthRuntimeSnapshot
    )
    unsubscribeAuthCurrentUser = authService.currentUser.subscribe(
      handleAuthCurrentUser
    )
    unsubscribeAuthRequest =
      authService.authRequest.subscribe(handleAuthRequest)
  })

  onDestroy(() => {
    handleCheckVersion++
    unsubscribeAuthRuntimeSnapshot()
    unsubscribeAuthCurrentUser()
    unsubscribeAuthRequest()
  })

  $: selectedTab = selectedIndex
</script>

<section class="simple-comment-login" class:is-loading={!isLoaded}>
  {#if !self}
    <div class="selection-tabs button-row">
      <button
        bind:this={loginTabButton}
        class:selected={selectedIndex === LoginTab.login}
        class="selection-tab selection-tab-login"
        on:click={onTabClick(LoginTab.login)}
        type="button">Login</button
      >
      <button
        class:selected={selectedIndex === LoginTab.signup}
        class="selection-tab selection-tab-signup"
        on:click={onTabClick(LoginTab.signup)}
        type="button">Signup</button
      >
      <button
        class:selected={selectedIndex === LoginTab.guest}
        class="selection-tab selection-tab-guest"
        on:click={onTabClick(LoginTab.guest)}
        type="button">Guest</button
      >
    </div>

    <div class="form-container">
      {#if selectedIndex === LoginTab.guest}
        <form
          class="guest-login-form login-form"
          id="guest-login-form"
          in:fly={{ y: 0, duration: 250 }}
          on:submit={onGuestClick}
        >
          {#if statusMessage && statusMessage.length}
            <p
              id="status-display"
              class="call-to-action"
              class:is-error={isError}
            >
              {statusMessage}
            </p>
          {:else}
            <p class="call-to-action">
              To comment as a guest, enter a display name and email below.
            </p>
          {/if}

          <InputField
            bind:value={displayName}
            helperText={displayNameHelperText}
            id="guest-name"
            labelText="Display Name"
            onInput={onGuestDisplayNameInput}
            onBlur={checkDisplayNameValid}
            status={displayNameStatus}
            required
          />
          <InputField
            bind:value={userEmail}
            helperText={userEmailHelperText}
            id="guest-email"
            labelText="Email"
            onInput={onUserEmailInput}
            onBlur={checkUserEmailValid}
            status={userEmailStatus}
            required
          />
        </form>
      {/if}

      {#if selectedIndex === LoginTab.login}
        <form
          class="user-login-form login-form"
          id="user-login-form"
          in:fly={{ y: 0, duration: 250 }}
          on:submit={onLoginClick}
        >
          {#if statusMessage && statusMessage.length}
            <p
              id="status-display"
              class="call-to-action"
              class:is-error={isError}
            >
              {statusMessage}
            </p>
          {:else}
            <p class="call-to-action">
              If you have an account, this is where you enter your user handle
              and password to log in.
            </p>
          {/if}
          <InputField
            id="login-user-id"
            labelText="User handle"
            helperText={loginUserIdHelperText}
            status={userIdStatus}
            bind:value={userId}
            required
          >
            <Avatar {userId} status={userIdStatus} slot="icon" />
          </InputField>

          <PasswordInput
            labelText="Password"
            helperText={userPasswordMessage}
            status={userPasswordStatus}
            id="login-password"
            bind:value={userPassword}
            required
          />
        </form>
      {/if}

      {#if selectedIndex === LoginTab.signup}
        <form
          class="signup-form login-form"
          id="signup-form"
          in:fly={{ y: 0, duration: 250 }}
          on:submit={onSignupClick}
        >
          {#if statusMessage && statusMessage.length}
            <p
              id="status-display"
              class="call-to-action"
              class:is-error={isError}
            >
              {statusMessage}
            </p>
            {#if offerLogin}
              <button
                type="button"
                class="switch-to-login"
                on:click={switchToLogin}
              >
                Switch to Login
              </button>
            {/if}
          {:else}
            <p class="call-to-action">
              Unlock the full power of our platform with a quick sign-up. Secure
              your ability to edit and manage your posts from any device,
              anytime. Don't just join the conversation, own it. Sign up today!
            </p>
          {/if}
          <InputField
            bind:value={displayName}
            helperText={displayNameHelperText}
            status={displayNameStatus}
            id="signup-name"
            labelText="Display name"
            onInput={onSignupDisplayNameInput}
            onBlur={checkDisplayNameValid}
            required
          />
          <InputField
            bind:value={userId}
            status={userIdStatus}
            helperText={userIdHelperText}
            id="signup-user-id"
            labelText="User handle"
            onBlur={onUserIdBlur}
            onInput={onUserIdInput}
          >
            <Avatar {userId} status={userIdStatus} slot="icon" />
          </InputField>

          <InputField
            bind:value={userEmail}
            helperText={userEmailHelperText}
            status={userEmailStatus}
            id="signup-email"
            labelText="Email"
            required
            type="email"
            onInput={onUserEmailInput}
          />
          <PasswordTwinInput
            bind:value={userPassword}
            bind:confirmValue={userPasswordConfirm}
            bind:isPasswordView
            id="signup-password"
            labelText="Password"
            helperText={userPasswordMessage}
            status={userPasswordStatus}
            onInput={handleSignupPasswordInput}
            required
          />
        </form>
      {/if}
    </div>
  {/if}
</section>
