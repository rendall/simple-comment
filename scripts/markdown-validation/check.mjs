import { readFileSync } from "node:fs"
import { lint } from "markdownlint/promise"
import { format } from "prettier"

const json = file => JSON.parse(readFileSync(file, "utf8"))
const files = json(process.argv[2])
const config = json(".markdownlint.json")
const prettier = json(".prettierrc.json")
console.log("Checking %d surviving Markdown file(s).", files.length)
for (const path of files) {
  // Treat even glob metacharacters and line breaks as filename data.
  const source = new TextDecoder("utf-8", { fatal: true }).decode(
    readFileSync(path)
  )
  const name = JSON.stringify(path)
  if ((await format(source, { ...prettier, parser: "markdown" })) !== source) {
    console.error("%s needs Prettier formatting", name)
    process.exitCode = 1
  }
  const { document } = await lint({ strings: { document: source }, config })
  for (const problem of document) {
    console.error(
      "%s:%d %s %s",
      name,
      problem.lineNumber,
      problem.ruleNames[0],
      problem.ruleDescription
    )
    process.exitCode = 1
  }
}
