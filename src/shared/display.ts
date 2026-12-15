import { UNDETERMINED_LANGUAGE } from "./constants"
import { currentUiLocale, t } from "./i18n"
import { canonicalLanguageTag, languageDisplayName } from "./language"

export function languageTagLabel(
  languageTag: string,
  locale = currentUiLocale(),
): string {
  if (
    languageTag.trim().length === 0 ||
    languageTag === UNDETERMINED_LANGUAGE
  ) {
    return t("languageNotSet")
  }

  const canonicalTag = canonicalLanguageTag(languageTag)
  return `${languageDisplayName(canonicalTag, locale)} (${canonicalTag})`
}

export function timestampLabel(timestamp: number): string {
  if (timestamp <= 0) {
    return t("timestampUnknown")
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp))
}
