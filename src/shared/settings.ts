import {
  DEFAULT_MINIMUM_PERCENTAGE,
  MINIMUM_PERCENTAGE_CEILING,
  MINIMUM_PERCENTAGE_FLOOR,
} from "./constants"

export interface ExtensionSettings {
  enabled: boolean
  automaticDetection: boolean
  rememberDetected: boolean
  minimumPercentage: number
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  automaticDetection: true,
  rememberDetected: true,
  minimumPercentage: DEFAULT_MINIMUM_PERCENTAGE,
}

export function clampMinimumPercentage(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_MINIMUM_PERCENTAGE
  }

  return Math.max(
    MINIMUM_PERCENTAGE_FLOOR,
    Math.min(MINIMUM_PERCENTAGE_CEILING, Math.round(value)),
  )
}

export function normalizeSettings(value: unknown): ExtensionSettings {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ...DEFAULT_SETTINGS }
  }

  const candidate = value as Partial<Record<keyof ExtensionSettings, unknown>>

  return {
    enabled:
      typeof candidate.enabled === "boolean"
        ? candidate.enabled
        : DEFAULT_SETTINGS.enabled,
    automaticDetection:
      typeof candidate.automaticDetection === "boolean"
        ? candidate.automaticDetection
        : DEFAULT_SETTINGS.automaticDetection,
    rememberDetected:
      typeof candidate.rememberDetected === "boolean"
        ? candidate.rememberDetected
        : DEFAULT_SETTINGS.rememberDetected,
    minimumPercentage:
      typeof candidate.minimumPercentage === "number"
        ? clampMinimumPercentage(candidate.minimumPercentage)
        : DEFAULT_SETTINGS.minimumPercentage,
  }
}
