import { describe, expect, it } from "vitest"
import { isSupportedPageUrl, normalizeHostName } from "@/shared/host"

describe("normalizeHostName", () => {
  it("normalizes case and trailing dots without changing subdomains", () => {
    expect(normalizeHostName("WWW.Example.COM.")).toBe("www.example.com")
    expect(normalizeHostName("example.com")).toBe("example.com")
  })
})

describe("isSupportedPageUrl", () => {
  it("accepts HTTP and HTTPS pages", () => {
    expect(isSupportedPageUrl("http://example.com")).toBe(true)
    expect(isSupportedPageUrl("https://example.com/path?q=1")).toBe(true)
  })

  it("rejects browser, extension, file, and malformed URLs", () => {
    expect(isSupportedPageUrl("chrome://extensions")).toBe(false)
    expect(isSupportedPageUrl("chrome-extension://id/page.html")).toBe(false)
    expect(isSupportedPageUrl("file:///tmp/page.html")).toBe(false)
    expect(isSupportedPageUrl("not a url")).toBe(false)
  })
})
