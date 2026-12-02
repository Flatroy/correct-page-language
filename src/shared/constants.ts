export const UNDETERMINED_LANGUAGE = "und"
export const NO_LANGUAGE_OVERRIDE = ""

export const STORAGE_KEYS = {
  settings: "settings",
  manualOverrides: "manualOverrides",
  detectedMemory: "detectedMemory",
} as const

export const MINIMUM_PERCENTAGE_FLOOR = 50
export const MINIMUM_PERCENTAGE_CEILING = 100
export const DEFAULT_MINIMUM_PERCENTAGE = 70

export const MAX_TEXT_SAMPLE_LENGTH = 4000
export const MINIMUM_DETECTION_TEXT_LENGTH = 120
export const DETECTION_DEBOUNCE_MS = 250
export const DETECTION_OBSERVER_TIMEOUT_MS = 12_000
export const MAX_REMEMBERED_SITES = 500
