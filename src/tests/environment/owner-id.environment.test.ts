import { it } from "@jest/globals"
import { isGuestId, validateUserId } from "../../lib/shared-utilities"

it("has a valid configured owner ID", () => {
  const ownerId = process.env.SIMPLE_COMMENT_MODERATOR_ID
  if (ownerId === undefined && process.env.NETLIFY !== "true") return

  if (
    ownerId === undefined ||
    !validateUserId(ownerId).isValid ||
    isGuestId(ownerId)
  ) {
    throw new Error(
      "SIMPLE_COMMENT_MODERATOR_ID must be 5–36 characters using lowercase letters, digits, hyphens, or underscores. The guest ID format is reserved."
    )
  }
})
