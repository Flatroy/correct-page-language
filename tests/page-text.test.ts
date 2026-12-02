import { describe, expect, it } from "vitest"
import {
  collectVisibleTextSample,
  normalizeWhitespace,
} from "@/shared/page-text"

describe("normalizeWhitespace", () => {
  it("collapses whitespace and trims the result", () => {
    expect(normalizeWhitespace("  hello\n\t world   again ")).toBe(
      "hello world again",
    )
  })
})

describe("collectVisibleTextSample", () => {
  it("collects visible body text in document order", () => {
    document.body.innerHTML = `
      <main>
        <p>Hello   visible world.</p>
        <div><span>This is page text.</span></div>
      </main>
    `

    expect(collectVisibleTextSample(document)).toBe(
      "Hello visible world. This is page text.",
    )
  })

  it("excludes scripts, styles, hidden content, templates, and embedded content", () => {
    document.body.innerHTML = `
      <p>Visible text.</p>
      <script>var hiddenScript = true;</script>
      <style>.hidden { display:none }</style>
      <template><p>Template text</p></template>
      <div hidden>Hidden text</div>
      <div aria-hidden="true">Aria hidden text</div>
      <svg><text>SVG text</text></svg>
    `

    expect(collectVisibleTextSample(document)).toBe("Visible text.")
  })

  it("respects the maximum sample length", () => {
    document.body.innerHTML = `<p>${"long text ".repeat(100)}</p>`
    const sample = collectVisibleTextSample(document, 40)
    expect(sample.length).toBeLessThanOrEqual(40)
    expect(sample).toBe("long text long text long text long text".slice(0, 40))
  })

  it("returns an empty string when the document has no body", () => {
    const emptyDocument = document.implementation.createHTMLDocument("empty")
    emptyDocument.body.remove()
    expect(collectVisibleTextSample(emptyDocument)).toBe("")
  })
})
