import { describe, expect, it } from "vitest"
import {
  createEmptyPageLanguageSnapshot,
  isPageLanguageSnapshot,
  MESSAGE_TYPES,
  parseContentScriptMessage,
} from "@/shared/messages"

describe("createEmptyPageLanguageSnapshot", () => {
  it("creates a complete unsupported-page state without nullable fields", () => {
    const snapshot = createEmptyPageLanguageSnapshot()

    expect(snapshot.supportedPage).toBe(false)
    expect(snapshot.hostname).toBe("")
    expect(snapshot.detection.status).toBe("unavailable")
    expect(snapshot.correction.action).toBe("keep")
    expect(snapshot.settings.enabled).toBe(true)
  })
})

describe("parseContentScriptMessage", () => {
  it("parses each supported message type", () => {
    expect(
      parseContentScriptMessage({
        type: MESSAGE_TYPES.getPageLanguageState,
      }),
    ).toEqual({ type: MESSAGE_TYPES.getPageLanguageState })

    expect(
      parseContentScriptMessage({
        type: MESSAGE_TYPES.setManualLanguage,
        language: "fr",
      }),
    ).toEqual({ type: MESSAGE_TYPES.setManualLanguage, language: "fr" })

    expect(
      parseContentScriptMessage({
        type: MESSAGE_TYPES.clearManualLanguage,
      }),
    ).toEqual({ type: MESSAGE_TYPES.clearManualLanguage })

    expect(
      parseContentScriptMessage({ type: MESSAGE_TYPES.detectNow }),
    ).toEqual({ type: MESSAGE_TYPES.detectNow })
  })

  it("rejects unknown and malformed messages", () => {
    expect(parseContentScriptMessage(undefined)).toEqual({ type: "unknown" })
    expect(parseContentScriptMessage(null)).toEqual({ type: "unknown" })
    expect(parseContentScriptMessage({ type: "other" })).toEqual({
      type: "unknown",
    })
    expect(
      parseContentScriptMessage({
        type: MESSAGE_TYPES.setManualLanguage,
      }),
    ).toEqual({ type: "unknown" })
  })
})

describe("isPageLanguageSnapshot", () => {
  it("accepts a complete snapshot", () => {
    expect(isPageLanguageSnapshot(createEmptyPageLanguageSnapshot())).toBe(true)
  })

  it("rejects malformed snapshots", () => {
    expect(isPageLanguageSnapshot(undefined)).toBe(false)
    expect(isPageLanguageSnapshot(null)).toBe(false)
    expect(isPageLanguageSnapshot({})).toBe(false)

    const snapshot = createEmptyPageLanguageSnapshot()
    expect(isPageLanguageSnapshot({ ...snapshot, hostname: undefined })).toBe(
      false,
    )
  })
})
