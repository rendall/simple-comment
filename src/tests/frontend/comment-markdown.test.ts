/** @jest-environment jsdom */
import {
  parseCommentMarkdown,
  renderCommentMarkdown,
} from "../../lib/comment-markdown"

const render = (source: string) => {
  const template = document.createElement("template")
  template.innerHTML = renderCommentMarkdown(source)
  return template.content
}

const linksInTokens = (source: string) =>
  parseCommentMarkdown(source)
    .flatMap(token => token.children ?? [])
    .filter(token => token.type === "link_open")
    .map(token => token.attrGet("href"))

test("renders the restricted formatting and preserves non-Markdown line breaks", () => {
  const dom = render(
    "***both*** **bold and *nested*** ~~strike~~ `code`\nNext line 👩🏽‍💻\n\n> quote\n\n- item\n  - nested\n\n2. numbered"
  )

  expect(dom.querySelector("em > strong")?.textContent).toBe("both")
  expect(dom.querySelector("strong > em")?.textContent).toBe("nested")
  expect(dom.querySelector("s")?.textContent).toBe("strike")
  expect(dom.querySelector("code")?.textContent).toBe("code")
  expect(dom.querySelector("p > br")?.nextSibling?.textContent).toContain(
    "Next line 👩🏽‍💻"
  )
  expect(dom.querySelector("blockquote > p")?.textContent).toBe("quote")
  expect(dom.querySelector("ul ul li")?.textContent).toBe("nested")
  expect(dom.querySelector("ol")?.getAttribute("start")).toBe("2")
})

test("leaves unsupported document syntax and raw HTML readable", () => {
  const dom = render(
    [
      "# heading",
      "---",
      "| one | two |",
      "| --- | --- |",
      "~~~",
      "code fence",
      "~~~",
      "    indented",
      '<img src="example.png" onerror="example()">',
      "<script>example()</script>",
      "<details open",
      "[label][ref]",
      "[ref]: /somewhere",
    ].join("\n\n")
  )

  expect(dom.querySelector("h1, hr, table, pre, img, script, details, a")).toBe(
    null
  )
  expect(dom.textContent).toContain("# heading")
  expect(dom.textContent).toContain("code fence")
  expect(dom.textContent).toContain("[ref]: /somewhere")
  expect(dom.textContent).toContain('<img src="example.png"')
  expect(dom.textContent).toContain("<script>example()</script>")
})

test.each([
  "http://example.test",
  "HTTPS://example.test/path",
  "https://example.test/a%2Fb?x=one&y=two#section",
  `https://example.test/${"long-segment".repeat(40)}`,
])("renders the full URL %s and emits a matching token", url => {
  const link = render(url).querySelector("a")

  expect(link?.textContent).toBe(url)
  expect(link?.getAttribute("href")).toBe(url)
  expect(linksInTokens(url)).toEqual([url])
})

test.each([
  "example.test",
  "ftp://example.test",
  "//example.test",
  "someone@example.test",
  "mailto:someone@example.test",
  "javascript:alert(1)",
  "data:text/html,example",
  "`https://example.test`",
  "https\\://example.test",
])("keeps %s inert", source => {
  expect(render(source).querySelector("a")).toBeNull()
  expect(linksInTokens(source)).toEqual([])
})

test("recognizes only visible URLs in unsupported link and image syntax", () => {
  const source =
    "[label](https://example.test/page) ![alt](https://example.test/image.png)"
  const dom = render(source)
  const anchors = Array.from(dom.querySelectorAll("a"))

  expect(dom.querySelector("img")).toBeNull()
  expect(dom.textContent).toContain("[label](")
  expect(dom.textContent).toContain("![alt](")
  expect(anchors.map(link => link.textContent)).toEqual(linksInTokens(source))
  expect(anchors).toHaveLength(2)
})

test("renders decoded entities and escapes as text", () => {
  const dom = render("\\*literal\\* &lt;em&gt; &amp; &#105;")

  expect(dom.querySelector("em")).toBeNull()
  expect(dom.querySelector("p")?.textContent).toBe("*literal* <em> & i")
})
