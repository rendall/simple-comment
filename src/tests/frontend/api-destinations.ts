export const entryOrigin = "https://service.example:4443"
export const destinations = [
  {
    setting: "*/.netlify/functions",
    url: entryOrigin + "/.netlify/functions",
    automatic: true,
  },
  { setting: "*/api/v1", url: entryOrigin + "/api/v1", automatic: true },
  { setting: "/api/v1", url: "/api/v1", automatic: false },
  {
    setting: "https://api.example/api",
    url: "https://api.example/api",
    automatic: false,
  },
]
