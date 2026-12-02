import { describe, expect, it } from "vitest"
import {
  languageForHost,
  normalizeRememberedLanguageMap,
  normalizeSiteLanguageMap,
  pruneSiteLanguageMap,
  rememberedLanguageForDeclaration,
  removeLanguageForHost,
  upsertLanguageForHost,
  upsertRememberedLanguageForHost,
} from "@/shared/site-rules"

describe("normalizeSiteLanguageMap", () => {
  it("normalizes hosts and language tags and drops invalid entries", () => {
    expect(
      normalizeSiteLanguageMap({
        "EXAMPLE.com.": { language: "FR", updatedAt: 10 },
        "bad-host-entry": { language: "!!!", updatedAt: 10 },
        "missing-language": { updatedAt: 10 },
        "zero-time.example": { language: "de", updatedAt: Number.NaN },
      }),
    ).toEqual({
      "example.com": { language: "fr", updatedAt: 10 },
      "zero-time.example": { language: "de", updatedAt: 0 },
    })
  })

  it("returns an empty map for malformed root values", () => {
    expect(normalizeSiteLanguageMap(undefined)).toEqual({})
    expect(normalizeSiteLanguageMap(null)).toEqual({})
    expect(normalizeSiteLanguageMap([])).toEqual({})
    expect(normalizeSiteLanguageMap("fr")).toEqual({})
  })
})

describe("site language map operations", () => {
  it("returns an empty override when the host is absent", () => {
    expect(languageForHost({}, "example.com")).toBe("")
  })

  it("upserts a canonical language for a normalized host", () => {
    expect(upsertLanguageForHost({}, "EXAMPLE.com.", "PT_br", 123)).toEqual({
      "example.com": { language: "pt-BR", updatedAt: 123 },
    })
  })

  it("does not upsert invalid input", () => {
    const initial = { "example.com": { language: "fr", updatedAt: 1 } }
    expect(upsertLanguageForHost(initial, "", "de", 2)).toEqual(initial)
    expect(upsertLanguageForHost(initial, "example.com", "!!!", 2)).toEqual(
      initial,
    )
  })

  it("removes only the requested host", () => {
    const initial = {
      "example.com": { language: "fr", updatedAt: 1 },
      "other.example": { language: "de", updatedAt: 2 },
    }

    expect(removeLanguageForHost(initial, "EXAMPLE.com.")).toEqual({
      "other.example": { language: "de", updatedAt: 2 },
    })
  })

  it("prunes oldest entries first", () => {
    const initial = {
      "oldest.example": { language: "fr", updatedAt: 1 },
      "middle.example": { language: "de", updatedAt: 2 },
      "newest.example": { language: "es", updatedAt: 3 },
    }

    expect(pruneSiteLanguageMap(initial, 2)).toEqual({
      "middle.example": { language: "de", updatedAt: 2 },
      "newest.example": { language: "es", updatedAt: 3 },
    })
  })

  it("copies the map when pruning is unnecessary", () => {
    const initial = { "example.com": { language: "fr", updatedAt: 1 } }
    const result = pruneSiteLanguageMap(initial, 1)
    expect(result).toEqual(initial)
    expect(result).not.toBe(initial)
  })
})

describe("normalizeRememberedLanguageMap", () => {
  it("keeps only entries with a valid declared language context", () => {
    expect(
      normalizeRememberedLanguageMap({
        "EXAMPLE.com": {
          language: "FR",
          declaredLanguage: "EN_us",
          updatedAt: 10,
        },
        "missing-declaration.example": {
          language: "fr",
          updatedAt: 10,
        },
        "bad-declaration.example": {
          language: "fr",
          declaredLanguage: "!!!",
          updatedAt: 10,
        },
        "missing-declared-lang.example": {
          language: "fr",
          declaredLanguage: "und",
          updatedAt: 11,
        },
      }),
    ).toEqual({
      "example.com": {
        language: "fr",
        declaredLanguage: "en-US",
        updatedAt: 10,
      },
      "missing-declared-lang.example": {
        language: "fr",
        declaredLanguage: "und",
        updatedAt: 11,
      },
    })
  })
})

describe("rememberedLanguageForDeclaration", () => {
  const memory = {
    "example.com": {
      language: "fr",
      declaredLanguage: "en-US",
      updatedAt: 10,
    },
  }

  it("returns the remembered language when the current declaration matches", () => {
    expect(rememberedLanguageForDeclaration(memory, "example.com", "en")).toBe(
      "fr",
    )
  })

  it("does not return the memory when the site declaration changed", () => {
    expect(rememberedLanguageForDeclaration(memory, "example.com", "de")).toBe(
      "",
    )
  })

  it("returns an empty value for an unknown host", () => {
    expect(
      rememberedLanguageForDeclaration(memory, "missing.example", "en"),
    ).toBe("")
  })

  it("matches an undetermined declaration only with another undetermined declaration", () => {
    const undeterminedMemory = {
      "example.com": {
        language: "fr",
        declaredLanguage: "und",
        updatedAt: 10,
      },
    }

    expect(
      rememberedLanguageForDeclaration(
        undeterminedMemory,
        "example.com",
        "und",
      ),
    ).toBe("fr")
    expect(
      rememberedLanguageForDeclaration(undeterminedMemory, "example.com", "en"),
    ).toBe("")
  })
})

describe("upsertRememberedLanguageForHost", () => {
  it("stores language and declaration in canonical form", () => {
    expect(
      upsertRememberedLanguageForHost(
        {},
        "EXAMPLE.com.",
        "PT_br",
        "EN_us",
        123,
      ),
    ).toEqual({
      "example.com": {
        language: "pt-BR",
        declaredLanguage: "en-US",
        updatedAt: 123,
      },
    })
  })

  it("stores an undetermined declaration as an explicit empty-state value", () => {
    expect(
      upsertRememberedLanguageForHost({}, "example.com", "fr", "und", 123),
    ).toEqual({
      "example.com": {
        language: "fr",
        declaredLanguage: "und",
        updatedAt: 123,
      },
    })
  })

  it("rejects invalid language or declaration input", () => {
    const initial = {
      "example.com": {
        language: "fr",
        declaredLanguage: "en",
        updatedAt: 1,
      },
    }

    expect(
      upsertRememberedLanguageForHost(initial, "example.com", "!!!", "en", 2),
    ).toEqual(initial)
    expect(
      upsertRememberedLanguageForHost(initial, "example.com", "fr", "!!!", 2),
    ).toEqual(initial)
  })
})
