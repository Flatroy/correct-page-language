import { UNDETERMINED_LANGUAGE } from "./constants"

export function canonicalLanguageTag(value: string): string {
  const normalizedInput = value.trim().replaceAll("_", "-")

  if (normalizedInput.length === 0) {
    return UNDETERMINED_LANGUAGE
  }

  try {
    const canonicalLocales = Intl.getCanonicalLocales(normalizedInput)
    return canonicalLocales.length > 0
      ? canonicalLocales[0]
      : UNDETERMINED_LANGUAGE
  } catch {
    return UNDETERMINED_LANGUAGE
  }
}

export function isUsableLanguageTag(value: string): boolean {
  return canonicalLanguageTag(value) !== UNDETERMINED_LANGUAGE
}

export function primaryLanguageSubtag(value: string): string {
  const canonicalTag = canonicalLanguageTag(value)

  if (canonicalTag === UNDETERMINED_LANGUAGE) {
    return UNDETERMINED_LANGUAGE
  }

  return canonicalTag.split("-")[0].toLowerCase()
}

export function languageTagsMatch(first: string, second: string): boolean {
  const firstPrimary = primaryLanguageSubtag(first)
  const secondPrimary = primaryLanguageSubtag(second)

  if (
    firstPrimary === UNDETERMINED_LANGUAGE ||
    secondPrimary === UNDETERMINED_LANGUAGE
  ) {
    return false
  }

  if (firstPrimary !== secondPrimary) {
    return false
  }

  if (firstPrimary !== "zh") {
    return true
  }

  return canonicalLanguageTag(first) === canonicalLanguageTag(second)
}

export function languageDisplayName(
  languageTag: string,
  locale = "en",
): string {
  const canonicalTag = canonicalLanguageTag(languageTag)

  if (canonicalTag === UNDETERMINED_LANGUAGE) {
    return "Undetermined"
  }

  try {
    const displayNames = new Intl.DisplayNames([locale], { type: "language" })
    return displayNames.of(canonicalTag) ?? canonicalTag
  } catch {
    return canonicalTag
  }
}
