declare module "*/installation-assistant/settings.js" {
  export const normalizeOrigin: (value: string) => string
  export const trustedProjectSlug: (hostname: string) => string | null
}

declare module "*/installation-assistant/site-classification.js" {
  export const classifySite: (
    server: string,
    client: string
  ) => "same-origin" | "same-site" | "cross-site" | "unknown"
}
