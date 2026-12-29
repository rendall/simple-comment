export const issueForm = "https://github.com/rendall/simple-comment/issues/new"

const observations = {
  error: {
    title: "An error appears when I add Simple Comment to my webpage",
    introduction:
      "When I open the published page, I see an error message. I expected to see a working comment box.",
    observation: "I see an error message.",
  },
  missing: {
    title: "The Simple Comment box doesn’t appear",
    introduction:
      "I can’t see a comment box on the published page. I’d like help checking the existing installation.",
    observation: "I can’t see a comment box.",
  },
  access: {
    title: "I need help with website access",
    introduction:
      "I need help checking whether my website can use my Simple Comment service.",
    observation: "I need help checking website access.",
  },
  other: {
    title: "I need help with Simple Comment on my webpage",
    introduction:
      "Something on my published page isn’t working as I expected. I’d like help checking it.",
    observation: "Something on my published page isn’t working as I expected.",
  },
}

export type Symptom = keyof typeof observations
export type Drafts = Partial<Record<Symptom, ReturnType<typeof newDraft>>>

// Only the owner's answer supplies context. The webpage and error details
// stay out of both drafts unless the owner explicitly adds them.
export const newDraft = (symptom: Symptom) => {
  const { title, introduction, observation } = observations[symptom]
  const address = "Public webpage address (optional)"
  const prompts = ["What I’ve tried (optional)", address]
  if (symptom === "error")
    prompts.unshift("Error message, with private details removed (optional)")

  return {
    title,
    description: [introduction, ...prompts].join("\n\n"),
    message: `Please help me troubleshoot Simple Comment on my published page. ${observation} Please check the existing widget and template before suggesting changes. Keep one copy. If you can’t inspect the site, walk me through the next check.\n\n${address}`,
  }
}
