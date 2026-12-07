export type SetupStatus = "configure" | "database" | "ready_to_test"

type Settings = Record<string, string | undefined>

const coreRuntimeKeys = [
  "SIMPLE_COMMENT_MODERATOR_ID",
  "SIMPLE_COMMENT_MODERATOR_PASSWORD",
  "SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL",
  "JWT_SECRET",
  "ALLOW_ORIGIN",
]

const hasSetting = (settings: Settings, key: string) =>
  Boolean(settings[key]?.trim())

export const hasCoreBuildSettings = (settings: Settings) => {
  const ownerId = settings.SIMPLE_COMMENT_MODERATOR_ID ?? ""
  const apiUrl =
    settings.VITE_SIMPLE_COMMENT_API_URL ?? settings.SIMPLE_COMMENT_API_URL
  return (
    /^[a-z0-9_-]{5,36}$/.test(ownerId) &&
    !/^guest-[a-z]{2}\d{3}-[a-z0-9]{5}$/.test(ownerId) &&
    Boolean(apiUrl?.trim())
  )
}

export const getSetupStatus = (
  buildReady: boolean,
  settings: Settings
): SetupStatus => {
  const partitioned = settings.PARTITIONED_COOKIES
  if (
    !buildReady ||
    !coreRuntimeKeys.every(key => hasSetting(settings, key)) ||
    (partitioned !== undefined &&
      partitioned !== "true" &&
      partitioned !== "false")
  ) {
    return "configure"
  }

  return hasSetting(settings, "DATABASE_NAME") &&
    hasSetting(settings, "DB_CONNECTION_STRING")
    ? "ready_to_test"
    : "database"
}
