import type { CorrectionDecision } from "./correction"
import type { DetectionResult } from "./detection"
import type { ExtensionSettings } from "./settings"
import { DEFAULT_SETTINGS } from "./settings"

export const MESSAGE_TYPES = {
  getPageLanguageState: "language-switcher:get-page-language-state",
  setManualLanguage: "language-switcher:set-manual-language",
  clearManualLanguage: "language-switcher:clear-manual-language",
  detectNow: "language-switcher:detect-now",
} as const

export interface GetPageLanguageStateMessage {
  type: typeof MESSAGE_TYPES.getPageLanguageState
}

export interface SetManualLanguageMessage {
  type: typeof MESSAGE_TYPES.setManualLanguage
  language: string
}

export interface ClearManualLanguageMessage {
  type: typeof MESSAGE_TYPES.clearManualLanguage
}

export interface DetectNowMessage {
  type: typeof MESSAGE_TYPES.detectNow
}

export type ContentScriptMessage =
  | GetPageLanguageStateMessage
  | SetManualLanguageMessage
  | ClearManualLanguageMessage
  | DetectNowMessage

export interface PageLanguageSnapshot {
  supportedPage: boolean
  hostname: string
  url: string
  originalDeclaredLanguage: string
  currentHtmlLanguage: string
  manualOverrideLanguage: string
  rememberedLanguage: string
  detection: DetectionResult
  correction: CorrectionDecision
  settings: ExtensionSettings
  textSampleLength: number
  lastDetectionAt: number
}

export function createEmptyPageLanguageSnapshot(): PageLanguageSnapshot {
  return {
    supportedPage: false,
    hostname: "",
    url: "",
    originalDeclaredLanguage: "und",
    currentHtmlLanguage: "und",
    manualOverrideLanguage: "",
    rememberedLanguage: "",
    detection: { status: "unavailable" },
    correction: { action: "keep", reason: "detection-unavailable" },
    settings: { ...DEFAULT_SETTINGS },
    textSampleLength: 0,
    lastDetectionAt: 0,
  }
}

export function parseContentScriptMessage(
  value: unknown,
): ContentScriptMessage | { type: "unknown" } {
  if (typeof value !== "object" || value === null) {
    return { type: "unknown" }
  }

  const candidate = value as { type?: unknown; language?: unknown }

  if (candidate.type === MESSAGE_TYPES.getPageLanguageState) {
    return { type: MESSAGE_TYPES.getPageLanguageState }
  }

  if (
    candidate.type === MESSAGE_TYPES.setManualLanguage &&
    typeof candidate.language === "string"
  ) {
    return {
      type: MESSAGE_TYPES.setManualLanguage,
      language: candidate.language,
    }
  }

  if (candidate.type === MESSAGE_TYPES.clearManualLanguage) {
    return { type: MESSAGE_TYPES.clearManualLanguage }
  }

  if (candidate.type === MESSAGE_TYPES.detectNow) {
    return { type: MESSAGE_TYPES.detectNow }
  }

  return { type: "unknown" }
}

export function isPageLanguageSnapshot(
  value: unknown,
): value is PageLanguageSnapshot {
  if (typeof value !== "object" || value === null) {
    return false
  }

  const candidate = value as Partial<PageLanguageSnapshot>

  return (
    typeof candidate.supportedPage === "boolean" &&
    typeof candidate.hostname === "string" &&
    typeof candidate.url === "string" &&
    typeof candidate.originalDeclaredLanguage === "string" &&
    typeof candidate.currentHtmlLanguage === "string" &&
    typeof candidate.manualOverrideLanguage === "string" &&
    typeof candidate.rememberedLanguage === "string" &&
    typeof candidate.textSampleLength === "number" &&
    typeof candidate.lastDetectionAt === "number" &&
    typeof candidate.detection === "object" &&
    typeof candidate.correction === "object" &&
    typeof candidate.settings === "object"
  )
}
