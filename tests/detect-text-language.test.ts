import { afterEach, describe, expect, it, vi } from "vitest"
import { detectTextLanguage } from "@/shared/detect-text-language"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("detectTextLanguage", () => {
  it("does not call Chrome for empty input", async () => {
    const detectLanguage = vi.fn()
    vi.stubGlobal("chrome", { i18n: { detectLanguage } })

    await expect(detectTextLanguage(" \n\t ")).resolves.toEqual({
      status: "empty-input",
    })
    expect(detectLanguage).not.toHaveBeenCalled()
  })

  it("normalizes a real Chrome detection response", async () => {
    const detectLanguage = vi.fn().mockResolvedValue({
      isReliable: true,
      languages: [{ language: "FR", percentage: 93 }],
    })
    vi.stubGlobal("chrome", { i18n: { detectLanguage } })

    await expect(detectTextLanguage("Bonjour tout le monde")).resolves.toEqual({
      status: "detected",
      language: "fr",
      percentage: 93,
      reliable: true,
    })
    expect(detectLanguage).toHaveBeenCalledWith("Bonjour tout le monde")
  })

  it("returns unavailable when the Chrome API is absent", async () => {
    await expect(detectTextLanguage("Bonjour")).resolves.toEqual({
      status: "unavailable",
    })
  })

  it("returns unavailable when Chrome detection rejects", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    const detectLanguage = vi.fn().mockRejectedValue(new Error("CLD failed"))
    vi.stubGlobal("chrome", { i18n: { detectLanguage } })

    await expect(detectTextLanguage("Bonjour")).resolves.toEqual({
      status: "unavailable",
    })
    expect(warn).toHaveBeenCalled()
  })
})
