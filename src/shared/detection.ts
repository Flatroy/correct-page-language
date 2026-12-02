import { UNDETERMINED_LANGUAGE } from "./constants"
import { canonicalLanguageTag } from "./language"

export type DetectionResult =
  | { status: "not-run" }
  | { status: "empty-input" }
  | { status: "unavailable" }
  | { status: "undetermined" }
  | {
      status: "detected"
      language: string
      percentage: number
      reliable: boolean
    }

export function createNotRunDetection(): DetectionResult {
  return { status: "not-run" }
}

export function createUnavailableDetection(): DetectionResult {
  return { status: "unavailable" }
}

export function createEmptyInputDetection(): DetectionResult {
  return { status: "empty-input" }
}

export function normalizeChromeDetection(value: unknown): DetectionResult {
  if (typeof value !== "object" || value === null) {
    return { status: "unavailable" }
  }

  const candidate = value as {
    isReliable?: unknown
    languages?: unknown
  }

  if (!Array.isArray(candidate.languages) || candidate.languages.length === 0) {
    return { status: "undetermined" }
  }

  const firstLanguage = candidate.languages[0] as {
    language?: unknown
    percentage?: unknown
  }

  if (typeof firstLanguage.language !== "string") {
    return { status: "undetermined" }
  }

  const language = canonicalLanguageTag(firstLanguage.language)

  if (language === UNDETERMINED_LANGUAGE) {
    return { status: "undetermined" }
  }

  const rawPercentage =
    typeof firstLanguage.percentage === "number" &&
    Number.isFinite(firstLanguage.percentage)
      ? firstLanguage.percentage
      : 0

  return {
    status: "detected",
    language,
    percentage: Math.max(0, Math.min(100, Math.round(rawPercentage))),
    reliable: candidate.isReliable === true,
  }
}
