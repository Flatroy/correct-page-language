import { UNDETERMINED_LANGUAGE } from "./constants"
import { canonicalLanguageTag, languageDisplayName } from "./language"

export function languageTagLabel(languageTag: string, locale = "en"): string {
  if (
    languageTag.trim().length === 0 ||
    languageTag === UNDETERMINED_LANGUAGE
  ) {
    return "Not set"
  }

  const canonicalTag = canonicalLanguageTag(languageTag)
  return `${languageDisplayName(canonicalTag, locale)} (${canonicalTag})`
}

export function timestampLabel(timestamp: number): string {
  if (timestamp <= 0) {
    return "Unknown"
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp))
}
