import { describe, expect, it } from "vitest"
import { canonicalLanguageTag } from "@/shared/language"
import { COMMON_LANGUAGE_OPTIONS } from "@/shared/supported-languages"

describe("COMMON_LANGUAGE_OPTIONS", () => {
  it("contains unique usable canonical language tags", () => {
    const canonicalTags = COMMON_LANGUAGE_OPTIONS.map(canonicalLanguageTag)

    expect(new Set(canonicalTags).size).toBe(COMMON_LANGUAGE_OPTIONS.length)
    expect(canonicalTags).not.toContain("und")
    expect(canonicalTags).toContain("he")
    expect(canonicalTags).toContain("ru")
    expect(canonicalTags).toContain("zh-CN")
  })
})
