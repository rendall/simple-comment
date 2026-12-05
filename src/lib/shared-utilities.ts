import isEmail from "validator/lib/isEmail"
import type {
  InvalidResult,
  UserId,
  ValidResult,
  ValidationResult,
} from "./simple-comment-types"

export const isValidResult = (
  validation: ValidationResult
): validation is ValidResult => validation.isValid

const USER_ID_MIN_LENGTH = 5
const USER_ID_MAX_LENGTH = 36
const INVALID_USER_ID_CHARACTERS = /[^a-z0-9_-]/g

export const REGISTERED_HANDLE_GUIDANCE = `Use ${USER_ID_MIN_LENGTH}–${USER_ID_MAX_LENGTH} characters: lowercase letters (a–z), digits (0–9), hyphens (-), or underscores (_).`
export const REGISTERED_HANDLE_RESERVED_ERROR =
  "This handle format is reserved for guest accounts."

export const validateUserId = (userId: string): ValidationResult => {
  if (typeof userId !== "string")
    return {
      isValid: false,
      reason: `Invalid user id '${userId}'`,
    } as InvalidResult

  type Validation = [(userId: string) => boolean, (id?: string) => string]
  const validations: Validation[] = [
    [
      id => id.length < USER_ID_MIN_LENGTH,
      id =>
        `'${id}' has only ${id?.length} characters, but it must be at least ${USER_ID_MIN_LENGTH} characters long.`,
    ],
    [
      id => id.length > USER_ID_MAX_LENGTH,
      id =>
        `'${id}' has ${id?.length} characters, but it must be no more than ${USER_ID_MAX_LENGTH} characters long.`,
    ],
    [
      id => id.match(INVALID_USER_ID_CHARACTERS) !== null,
      id =>
        `'${id}' must have only lower-case letters, numbers and the characters - and _, but '${id}' contains ${id?.match(
          INVALID_USER_ID_CHARACTERS
        )}`,
    ],
  ]

  const results = validations.map(([predicate, reason]) =>
    predicate(userId)
      ? { isValid: false, reason: reason(userId) }
      : { isValid: true }
  ) as ValidationResult[]

  return joinValidations(results)
}

/**
 * Takes an array of validation results and returns a single validation result.
 * If all validation results are valid, returns a valid result.
 * If any validation results are invalid, returns an invalid result with a reason that is a combination of the reasons for all invalid results.
 *
 * @param {ValidationResult[]} validations - An array of validation results to join.
 * @returns {ValidationResult} - A single validation result that is either valid (if all input results are valid) or invalid (if any input results are invalid). If the result is invalid, the reason is a combination of the reasons for all invalid input results.
 */ export const joinValidations = (
  validations: ValidationResult[]
): ValidationResult =>
  validations.reduce<ValidationResult>(
    (joinedResult: ValidationResult, result: ValidationResult) =>
      isValidResult(result)
        ? joinedResult
        : isValidResult(joinedResult)
          ? result
          : {
              isValid: false,
              reason: `${joinedResult.reason} ${result.reason}`,
            },
    { isValid: true } as ValidResult
  )

export const validateEmail = (email: string): ValidationResult => {
  if (!email || email.length === 0)
    return { isValid: false, reason: "Email is required." }
  const isValid = isEmail(email, { allow_utf8_local_part: false })
  if (isValid) return { isValid: true }
  else
    return {
      isValid: false,
      reason: `'${email}' is not a valid email address.`,
    }
}

// This validation is intended to be as broad as possible but
// may still get it wrong in your use case
// (q.v. https://www.kalzumeus.com/2010/06/17/falsehoods-programmers-believe-about-names/ )
export const NEUTRAL_PUBLIC_NAME = "Community member"

export const normalizeDisplayName = (name: string) => name.trim()

export const validateDisplayName = (name: string): ValidationResult => {
  name = normalizeDisplayName(name)
  if (name.length === 0)
    return { isValid: false, reason: "Display name is required." }
  if (name.length < 2)
    return { isValid: false, reason: "Display name is too short." }
  if (name.length > 100)
    return { isValid: false, reason: "Display name is too long." }
  return { isValid: true }
}

export const isGuestId = (userId?: UserId) =>
  userId && userId.match(/^guest-[a-z]{2}\d{3}-[a-z0-9]{5}$/) !== null

export const validateRegisteredHandle = (handle: UserId): ValidationResult => {
  if (handle === "")
    return { isValid: false, reason: "User handle is required." }

  const validation = validateUserId(handle)
  if (isValidResult(validation) && isGuestId(handle))
    return { isValid: false, reason: REGISTERED_HANDLE_RESERVED_ERROR }

  return validation
}

export const isRtl = (text: string) =>
  // eslint-disable-next-line no-misleading-character-class
  /[\u0600-\u06FF\u0750-\u077F\u0590-\u05FF\u05B0-\u05FF\u05F0-\u05FF]/.test(
    text
  )
