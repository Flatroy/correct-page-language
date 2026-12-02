import { describe, expect, it } from "vitest"
import { languageTagLabel, timestampLabel } from "@/shared/display"

describe("languageTagLabel", () => {
  it("formats a language with display name and canonical tag", () => {
    expect(languageTagLabel("FR")).toBe("French (fr)")
  })

  it("uses an explicit empty-state label", () => {
    expect(languageTagLabel("")).toBe("Not set")
    expect(languageTagLabel("und")).toBe("Not set")
  })
})

describe("timestampLabel", () => {
  it("uses an explicit empty-state label for missing timestamps", () => {
    expect(timestampLabel(0)).toBe("Unknown")
  })

  it("formats real timestamps", () => {
    expect(timestampLabel(Date.UTC(2026, 0, 2, 3, 4))).not.toBe("Unknown")
  })
})
