import { describe, expect, it } from "vitest"
import {
  createNotRunCorrection,
  decideLanguageCorrection,
  type CorrectionInput,
} from "@/shared/correction"
import type { DetectionResult } from "@/shared/detection"

function input(overrides: Partial<CorrectionInput>): CorrectionInput {
  return {
    extensionEnabled: true,
    automaticDetectionEnabled: true,
    declaredLanguage: "en",
    manualOverrideLanguage: "",
    rememberedLanguage: "",
    minimumPercentage: 70,
    detection: { status: "not-run" },
    ...overrides,
  }
}

function detected(
  language: string,
  percentage = 90,
  reliable = true,
): DetectionResult {
  return { status: "detected", language, percentage, reliable }
}

describe("createNotRunCorrection", () => {
  it("creates the explicit initial state", () => {
    expect(createNotRunCorrection()).toEqual({
      action: "keep",
      reason: "not-run",
    })
  })
})

describe("decideLanguageCorrection", () => {
  it("does nothing when the extension is disabled", () => {
    expect(
      decideLanguageCorrection(
        input({
          extensionEnabled: false,
          manualOverrideLanguage: "fr",
        }),
      ),
    ).toEqual({ action: "keep", reason: "extension-disabled" })
  })

  it("manual override wins over detection and memory", () => {
    expect(
      decideLanguageCorrection(
        input({
          manualOverrideLanguage: "de",
          rememberedLanguage: "fr",
          detection: detected("fr"),
        }),
      ),
    ).toEqual({
      action: "apply",
      language: "de",
      reason: "manual-override",
      percentage: 100,
    })
  })

  it("does not use memory or detection when automatic detection is disabled", () => {
    expect(
      decideLanguageCorrection(
        input({
          automaticDetectionEnabled: false,
          rememberedLanguage: "fr",
          detection: detected("fr"),
        }),
      ),
    ).toEqual({ action: "keep", reason: "automatic-detection-disabled" })
  })

  it("applies a reliable detected language when declared language differs", () => {
    expect(
      decideLanguageCorrection(input({ detection: detected("fr", 86, true) })),
    ).toEqual({
      action: "apply",
      language: "fr",
      reason: "detected-language",
      percentage: 86,
    })
  })

  it("keeps the language when the declared language already matches", () => {
    expect(
      decideLanguageCorrection(
        input({
          declaredLanguage: "en-US",
          detection: detected("en", 98, true),
        }),
      ),
    ).toEqual({ action: "keep", reason: "already-correct" })
  })

  it("does not apply detection below the confidence threshold", () => {
    expect(
      decideLanguageCorrection(input({ detection: detected("fr", 69, true) })),
    ).toEqual({ action: "keep", reason: "detection-not-reliable" })
  })

  it("does not apply unreliable detection", () => {
    expect(
      decideLanguageCorrection(input({ detection: detected("fr", 99, false) })),
    ).toEqual({ action: "keep", reason: "detection-not-reliable" })
  })

  it("falls back to remembered language before detection completes", () => {
    expect(
      decideLanguageCorrection(input({ rememberedLanguage: "fr" })),
    ).toEqual({
      action: "apply",
      language: "fr",
      reason: "remembered-language",
      percentage: 0,
    })
  })

  it("falls back to remembered language when detection is unavailable", () => {
    expect(
      decideLanguageCorrection(
        input({
          rememberedLanguage: "fr",
          detection: { status: "unavailable" },
        }),
      ),
    ).toEqual({
      action: "apply",
      language: "fr",
      reason: "remembered-language",
      percentage: 0,
    })
  })

  it("keeps remembered language when a new detection is not reliable enough", () => {
    expect(
      decideLanguageCorrection(
        input({
          rememberedLanguage: "fr",
          detection: detected("de", 55, false),
        }),
      ),
    ).toEqual({
      action: "apply",
      language: "fr",
      reason: "remembered-language",
      percentage: 0,
    })
  })

  it("does not use remembered language when it already matches the declared language", () => {
    expect(
      decideLanguageCorrection(
        input({
          declaredLanguage: "fr-CA",
          rememberedLanguage: "fr",
        }),
      ),
    ).toEqual({ action: "keep", reason: "not-run" })
  })

  it("reports unavailable for completed non-detections without memory", () => {
    expect(
      decideLanguageCorrection(input({ detection: { status: "empty-input" } })),
    ).toEqual({ action: "keep", reason: "detection-unavailable" })
  })
})
