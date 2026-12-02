import { NO_LANGUAGE_OVERRIDE, UNDETERMINED_LANGUAGE } from "./constants"
import { normalizeHostName } from "./host"
import {
  canonicalLanguageTag,
  isUsableLanguageTag,
  languageTagsMatch,
} from "./language"

export interface SiteLanguageEntry {
  language: string
  updatedAt: number
}

export interface RememberedLanguageEntry extends SiteLanguageEntry {
  declaredLanguage: string
}

function isValidDeclaredLanguageTag(value: string): boolean {
  return (
    value.trim().toLowerCase() === UNDETERMINED_LANGUAGE ||
    isUsableLanguageTag(value)
  )
}

function declaredLanguagesMatch(first: string, second: string): boolean {
  const firstCanonical = canonicalLanguageTag(first)
  const secondCanonical = canonicalLanguageTag(second)

  if (
    firstCanonical === UNDETERMINED_LANGUAGE ||
    secondCanonical === UNDETERMINED_LANGUAGE
  ) {
    return firstCanonical === secondCanonical
  }

  return languageTagsMatch(firstCanonical, secondCanonical)
}

export type SiteLanguageMap<
  Entry extends SiteLanguageEntry = SiteLanguageEntry,
> = Record<string, Entry>

interface NormalizedEntryFields {
  hostname: string
  language: string
  updatedAt: number
}

type NormalizedEntryFieldsResult =
  { status: "valid"; fields: NormalizedEntryFields } | { status: "invalid" }

function normalizeCommonEntryFields(
  hostname: string,
  value: unknown,
): NormalizedEntryFieldsResult {
  if (typeof value !== "object" || value === null) {
    return { status: "invalid" }
  }

  const candidate = value as { language?: unknown; updatedAt?: unknown }

  if (
    typeof candidate.language !== "string" ||
    !isUsableLanguageTag(candidate.language)
  ) {
    return { status: "invalid" }
  }

  const normalizedHost = normalizeHostName(hostname)

  if (normalizedHost.length === 0) {
    return { status: "invalid" }
  }

  return {
    status: "valid",
    fields: {
      hostname: normalizedHost,
      language: canonicalLanguageTag(candidate.language),
      updatedAt:
        typeof candidate.updatedAt === "number" &&
        Number.isFinite(candidate.updatedAt)
          ? candidate.updatedAt
          : 0,
    },
  }
}

export function normalizeSiteLanguageMap(value: unknown): SiteLanguageMap {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {}
  }

  return Object.entries(value).reduce<SiteLanguageMap>(
    (normalized, [hostname, entry]) => {
      const result = normalizeCommonEntryFields(hostname, entry)

      if (result.status === "invalid") {
        return normalized
      }

      normalized[result.fields.hostname] = {
        language: result.fields.language,
        updatedAt: result.fields.updatedAt,
      }

      return normalized
    },
    {},
  )
}

export function normalizeRememberedLanguageMap(
  value: unknown,
): SiteLanguageMap<RememberedLanguageEntry> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {}
  }

  return Object.entries(value).reduce<SiteLanguageMap<RememberedLanguageEntry>>(
    (normalized, [hostname, entry]) => {
      const result = normalizeCommonEntryFields(hostname, entry)

      if (
        result.status === "invalid" ||
        typeof entry !== "object" ||
        entry === null
      ) {
        return normalized
      }

      const candidate = entry as { declaredLanguage?: unknown }

      if (
        typeof candidate.declaredLanguage !== "string" ||
        !isValidDeclaredLanguageTag(candidate.declaredLanguage)
      ) {
        return normalized
      }

      normalized[result.fields.hostname] = {
        language: result.fields.language,
        updatedAt: result.fields.updatedAt,
        declaredLanguage: canonicalLanguageTag(candidate.declaredLanguage),
      }

      return normalized
    },
    {},
  )
}

export function languageForHost<Entry extends SiteLanguageEntry>(
  siteLanguageMap: SiteLanguageMap<Entry>,
  hostname: string,
): string {
  const normalizedHost = normalizeHostName(hostname)
  const entry = siteLanguageMap[normalizedHost]
  return entry ? entry.language : NO_LANGUAGE_OVERRIDE
}

export function rememberedLanguageForDeclaration(
  rememberedMap: SiteLanguageMap<RememberedLanguageEntry>,
  hostname: string,
  declaredLanguage: string,
): string {
  const normalizedHost = normalizeHostName(hostname)
  const entry = rememberedMap[normalizedHost]

  if (!entry) {
    return NO_LANGUAGE_OVERRIDE
  }

  return declaredLanguagesMatch(entry.declaredLanguage, declaredLanguage)
    ? entry.language
    : NO_LANGUAGE_OVERRIDE
}

export function upsertLanguageForHost(
  siteLanguageMap: SiteLanguageMap,
  hostname: string,
  language: string,
  updatedAt: number,
): SiteLanguageMap {
  const normalizedHost = normalizeHostName(hostname)

  if (normalizedHost.length === 0 || !isUsableLanguageTag(language)) {
    return { ...siteLanguageMap }
  }

  return {
    ...siteLanguageMap,
    [normalizedHost]: {
      language: canonicalLanguageTag(language),
      updatedAt,
    },
  }
}

export function upsertRememberedLanguageForHost(
  rememberedMap: SiteLanguageMap<RememberedLanguageEntry>,
  hostname: string,
  language: string,
  declaredLanguage: string,
  updatedAt: number,
): SiteLanguageMap<RememberedLanguageEntry> {
  const normalizedHost = normalizeHostName(hostname)

  if (
    normalizedHost.length === 0 ||
    !isUsableLanguageTag(language) ||
    !isValidDeclaredLanguageTag(declaredLanguage)
  ) {
    return { ...rememberedMap }
  }

  return {
    ...rememberedMap,
    [normalizedHost]: {
      language: canonicalLanguageTag(language),
      declaredLanguage: canonicalLanguageTag(declaredLanguage),
      updatedAt,
    },
  }
}

export function removeLanguageForHost<Entry extends SiteLanguageEntry>(
  siteLanguageMap: SiteLanguageMap<Entry>,
  hostname: string,
): SiteLanguageMap<Entry> {
  const normalizedHost = normalizeHostName(hostname)
  const nextMap = { ...siteLanguageMap }
  delete nextMap[normalizedHost]
  return nextMap
}

export function pruneSiteLanguageMap<Entry extends SiteLanguageEntry>(
  siteLanguageMap: SiteLanguageMap<Entry>,
  maximumEntries: number,
): SiteLanguageMap<Entry> {
  const entries = Object.entries(siteLanguageMap)

  if (entries.length <= maximumEntries) {
    return { ...siteLanguageMap }
  }

  const retainedEntries = entries
    .sort((first, second) => second[1].updatedAt - first[1].updatedAt)
    .slice(0, maximumEntries)

  return Object.fromEntries(retainedEntries)
}
