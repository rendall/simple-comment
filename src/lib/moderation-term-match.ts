import {
  normalizeModerationText,
  readModerationTerms,
} from "./moderation-terms"

let moderationTerms: readonly string[] | undefined

export const containsModerationTerm = (text: string) => {
  if (!moderationTerms) {
    try {
      moderationTerms = readModerationTerms()
    } catch {
      console.error(
        "The moderation terms file could not be loaded. Term filtering is disabled."
      )
      moderationTerms = []
    }
  }

  const normalized = normalizeModerationText(text)
  return moderationTerms.some(term => normalized.includes(term))
}
