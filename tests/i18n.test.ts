import { afterEach, describe, expect, it, vi } from "vitest"
import { applyDocumentLocale, currentUiLocale, t } from "@/shared/i18n"

afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.lang = "en"
  document.documentElement.dir = "ltr"
})

describe("t", () => {
  it("uses the English fallback and inserts numbered substitutions", () => {
    expect(t("correctionManualOverride", ["French (fr)"])).toBe(
      "Manual language override: French (fr)",
    )
    expect(t("labelMinimumConfidence", [85])).toBe(
      "Minimum detection confidence: 85%",
    )
  })

  it("uses chrome.i18n when the browser returns a localized message", () => {
    const getMessage = vi.fn().mockReturnValue("Correction manuelle : French")
    vi.stubGlobal("chrome", { i18n: { getMessage } })

    expect(t("correctionManualOverride", ["French"])).toBe(
      "Correction manuelle : French",
    )
    expect(getMessage).toHaveBeenCalledWith("correctionManualOverride", [
      "French",
    ])
  })

  it("uses the English fallback when chrome.i18n returns an empty message", () => {
    vi.stubGlobal("chrome", { i18n: { getMessage: vi.fn().mockReturnValue("") } })

    expect(t("buttonSaveOverride")).toBe("Save language override")
  })
})

describe("currentUiLocale", () => {
  it("uses the Chrome UI language when available", () => {
    vi.stubGlobal("chrome", {
      i18n: { getUILanguage: vi.fn().mockReturnValue("pt-BR") },
    })

    expect(currentUiLocale()).toBe("pt-BR")
  })

  it("falls back to the navigator language", () => {
    vi.stubGlobal("chrome", undefined)

    expect(currentUiLocale()).toBe(navigator.language)
  })
})

describe("applyDocumentLocale", () => {
  it("applies right-to-left direction for RTL Chrome UI languages", () => {
    vi.stubGlobal("chrome", {
      i18n: { getUILanguage: vi.fn().mockReturnValue("ar") },
    })

    applyDocumentLocale()

    expect(document.documentElement.lang).toBe("ar")
    expect(document.documentElement.dir).toBe("rtl")
  })

  it("applies left-to-right direction for other Chrome UI languages", () => {
    vi.stubGlobal("chrome", {
      i18n: { getUILanguage: vi.fn().mockReturnValue("fr") },
    })

    applyDocumentLocale()

    expect(document.documentElement.lang).toBe("fr")
    expect(document.documentElement.dir).toBe("ltr")
  })
})
