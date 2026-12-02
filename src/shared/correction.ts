import { NO_LANGUAGE_OVERRIDE } from "./constants"
import type { DetectionResult } from "./detection"
import { isUsableLanguageTag, languageTagsMatch } from "./language"

export type CorrectionDecision =
  | {
      action: "apply"
      language: string
      reason: "manual-override" | "remembered-language" | "detected-language"
      percentage: number
    }
  | {
      action: "keep"
      reason:
        | "not-run"
        | "extension-disabled"
        | "automatic-detection-disabled"
        | "already-correct"
        | "detection-not-reliable"
        | "detection-unavailable"
    }

export interface CorrectionInput {
  extensionEnabled: boolean
  automaticDetectionEnabled: boolean
  declaredLanguage: string
  manualOverrideLanguage: string
  rememberedLanguage: string
  minimumPercentage: number
  detection: DetectionResult
}

export function createNotRunCorrection(): CorrectionDecision {
  return { action: "keep", reason: "not-run" }
}

export function decideLanguageCorrection(
  input: CorrectionInput,
): CorrectionDecision {
  if (!input.extensionEnabled) {
    return { action: "keep", reason: "extension-disabled" }
  }

  if (
    input.manualOverrideLanguage !== NO_LANGUAGE_OVERRIDE &&
    isUsableLanguageTag(input.manualOverrideLanguage)
  ) {
    return {
      action: "apply",
      language: input.manualOverrideLanguage,
      reason: "manual-override",
      percentage: 100,
    }
  }

  if (!input.automaticDetectionEnabled) {
    return { action: "keep", reason: "automatic-detection-disabled" }
  }

  if (input.detection.status === "detected") {
    const detectionIsUsable =
      input.detection.reliable &&
      input.detection.percentage >= input.minimumPercentage &&
      isUsableLanguageTag(input.detection.language)

    if (detectionIsUsable) {
      if (languageTagsMatch(input.declaredLanguage, input.detection.language)) {
        return { action: "keep", reason: "already-correct" }
      }

      return {
        action: "apply",
        language: input.detection.language,
        reason: "detected-language",
        percentage: input.detection.percentage,
      }
    }
  }

  if (
    input.rememberedLanguage !== NO_LANGUAGE_OVERRIDE &&
    isUsableLanguageTag(input.rememberedLanguage) &&
    !languageTagsMatch(input.declaredLanguage, input.rememberedLanguage)
  ) {
    return {
      action: "apply",
      language: input.rememberedLanguage,
      reason: "remembered-language",
      percentage: 0,
    }
  }

  if (input.detection.status === "detected") {
    return { action: "keep", reason: "detection-not-reliable" }
  }

  if (
    input.detection.status === "empty-input" ||
    input.detection.status === "undetermined" ||
    input.detection.status === "unavailable"
  ) {
    return { action: "keep", reason: "detection-unavailable" }
  }

  return { action: "keep", reason: "not-run" }
}
