const validators = {
  SIMPLE_COMMENT_MODERATOR_ID: value => {
    if (!/^[a-z0-9_-]{5,36}$/.test(value))
      return "Use 5–36 lowercase letters, numbers, dashes or underscores."
    if (/^guest-[a-z]{2}\d{3}-[a-z0-9]{5}$/.test(value))
      return "This username format is reserved for guests. Choose another username."
    return ""
  },
  SIMPLE_COMMENT_MODERATOR_PASSWORD: value =>
    value.trim() && /^[\x20-\x7e]+$/.test(value)
      ? ""
      : "Use a nonblank password with printable ASCII characters so you can sign in to the demo.",
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: value =>
    /^[\w.!#$%&'*+/=?^\x60{|}~-]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+$/i.test(
      value
    )
      ? ""
      : "Enter a contact email address, such as owner@example.com.",
}

export const validateSetting = (name, value) => validators[name](value)
