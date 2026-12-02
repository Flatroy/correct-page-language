import { describe, expect, it } from "vitest"
import { UNDETERMINED_LANGUAGE } from "@/shared/constants"
import {
  canonicalLanguageTag,
  isUsableLanguageTag,
  languageDisplayName,
  languageTagsMatch,
  primaryLanguageSubtag,
} from "@/shared/language"

describe("canonicalLanguageTag", () => {
  it("canonicalizes capitalization and underscores", () => {
    expect(canonicalLanguageTag("EN_us")).toBe("en-US")
    expect(canonicalLanguageTag("zh-cn")).toBe("zh-CN")
  })

  it("returns undetermined for empty and malformed input", () => {
    expect(canonicalLanguageTag("")).toBe(UNDETERMINED_LANGUAGE)
    expect(canonicalLanguageTag("   ")).toBe(UNDETERMINED_LANGUAGE)
    expect(canonicalLanguageTag("!!!")).toBe(UNDETERMINED_LANGUAGE)
  })
})

describe("isUsableLanguageTag", () => {
  it("accepts structurally valid tags", () => {
    expect(isUsableLanguageTag("fr")).toBe(true)
    expect(isUsableLanguageTag("pt-BR")).toBe(true)
  })

  it("rejects empty, malformed, and undetermined tags", () => {
    expect(isUsableLanguageTag("")).toBe(false)
    expect(isUsableLanguageTag("!!!")).toBe(false)
    expect(isUsableLanguageTag("und")).toBe(false)
  })
})

describe("primaryLanguageSubtag", () => {
  it("returns the primary subtag in lowercase", () => {
    expect(primaryLanguageSubtag("en-US")).toBe("en")
    expect(primaryLanguageSubtag("zh-Hant-TW")).toBe("zh")
  })

  it("returns undetermined for invalid input", () => {
    expect(primaryLanguageSubtag("!!!")).toBe(UNDETERMINED_LANGUAGE)
  })
})

describe("languageTagsMatch", () => {
  it("treats regional variants of the same language as equivalent for most languages", () => {
    expect(languageTagsMatch("en", "en-US")).toBe(true)
    expect(languageTagsMatch("pt-PT", "pt-BR")).toBe(true)
  })

  it("does not match different primary languages", () => {
    expect(languageTagsMatch("en", "fr")).toBe(false)
  })

  it("keeps Chinese variants distinct because translation behavior differs", () => {
    expect(languageTagsMatch("zh-CN", "zh-TW")).toBe(false)
    expect(languageTagsMatch("zh", "zh-CN")).toBe(false)
    expect(languageTagsMatch("zh-CN", "zh-CN")).toBe(true)
  })

  it("does not match undetermined input", () => {
    expect(languageTagsMatch("und", "en")).toBe(false)
    expect(languageTagsMatch("en", "und")).toBe(false)
  })
})

describe("languageDisplayName", () => {
  it("returns a readable language name", () => {
    expect(languageDisplayName("fr", "en")).toBe("French")
  })

  it("returns Undetermined for the undetermined tag", () => {
    expect(languageDisplayName("und", "en")).toBe("Undetermined")
  })
})
