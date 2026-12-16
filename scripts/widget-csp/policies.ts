export const controls = [
  "inlineScript",
  "eval",
  "scriptOrigin",
  "inlineStyleElement",
  "inlineStyleAttribute",
  "stylesheetOrigin",
  "fontOrigin",
  "connectionOrigin",
  "imageOrigin",
  "dataImage",
] as const

export type Control = (typeof controls)[number]
export type Policy = {
  name: string
  header?: string
  blocked?: readonly Control[]
  knownGaps?: readonly string[]
  writeFlow?: boolean
}

export const policies = (service: string): Policy[] => {
  const scriptOrigins = `script-src ${service}`
  const stylesheetOrigins = `style-src ${service} 'unsafe-inline'`
  const noStyleElements = `style-src-elem ${service}`
  const noStyleAttributes = "style-src-attr 'none'"
  const imageOrigins = `img-src ${service}`
  const routeOrigins = `font-src ${service}; connect-src ${service}`
  const combined = `default-src 'none'; ${scriptOrigins}; ${routeOrigins}`
  const strictStyles = `style-src ${service}; ${noStyleAttributes}`
  const combinedControls: Control[] = [
    "inlineScript",
    "eval",
    "scriptOrigin",
    "stylesheetOrigin",
    "fontOrigin",
    "connectionOrigin",
    "imageOrigin",
  ]
  const strictControls: Control[] = [
    ...combinedControls,
    "inlineStyleElement",
    "inlineStyleAttribute",
  ]
  const elementGaps = ["style-src-elem:inline", "loading-animation"]
  const attributeGaps = ["style-src-attr:inline"]
  const styleGaps = [...elementGaps, ...attributeGaps]
  return [
    { name: "no-policy", writeFlow: true },
    {
      name: "no-inline-script",
      header: `${scriptOrigins} 'unsafe-eval'`,
      blocked: ["inlineScript", "scriptOrigin"],
    },
    {
      name: "no-eval",
      header: `${scriptOrigins} 'unsafe-inline'`,
      blocked: ["eval", "scriptOrigin"],
    },
    {
      name: "script-origin",
      header: `${scriptOrigins} 'unsafe-inline' 'unsafe-eval'`,
      blocked: ["scriptOrigin"],
    },
    {
      name: "stylesheet-origin",
      header: stylesheetOrigins,
      blocked: ["stylesheetOrigin"],
    },
    {
      name: "no-inline-style-elements",
      header: `${stylesheetOrigins}; ${noStyleElements}`,
      blocked: ["inlineStyleElement", "stylesheetOrigin"],
      knownGaps: elementGaps,
      writeFlow: true,
    },
    {
      name: "no-inline-style-attributes",
      header: `${stylesheetOrigins}; ${noStyleAttributes}`,
      blocked: ["inlineStyleAttribute", "stylesheetOrigin"],
      knownGaps: attributeGaps,
      writeFlow: true,
    },
    {
      name: "font-origin",
      header: `font-src ${service}`,
      blocked: ["fontOrigin"],
    },
    {
      name: "connection-origin",
      header: `connect-src ${service}`,
      blocked: ["connectionOrigin"],
      writeFlow: true,
    },
    {
      name: "image-origin-with-data",
      header: `${imageOrigins} data:`,
      blocked: ["imageOrigin"],
    },
    {
      name: "image-origin-without-data",
      header: imageOrigins,
      blocked: ["imageOrigin", "dataImage"],
      knownGaps: ["img-src:data", "avatar"],
    },
    {
      name: "combined-origin-restricted",
      header: `${combined}; ${stylesheetOrigins}; ${imageOrigins} data:`,
      blocked: combinedControls,
      writeFlow: true,
    },
    {
      name: "combined-strict-styles",
      header: `${combined}; ${strictStyles}; ${imageOrigins} data:`,
      blocked: strictControls,
      knownGaps: styleGaps,
      writeFlow: true,
    },
    {
      name: "combined-strict-styles-and-images",
      header: `${combined}; ${strictStyles}; ${imageOrigins}`,
      blocked: [...strictControls, "dataImage"],
      knownGaps: [...styleGaps, "img-src:data", "avatar"],
      writeFlow: true,
    },
  ]
}
