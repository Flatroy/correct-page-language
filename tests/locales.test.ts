import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const SUPPORTED_CHROME_LOCALES = [
  "ar",
  "am",
  "bg",
  "bn",
  "ca",
  "cs",
  "da",
  "de",
  "el",
  "en",
  "en_AU",
  "en_GB",
  "en_US",
  "es",
  "es_419",
  "et",
  "fa",
  "fi",
  "fil",
  "fr",
  "gu",
  "he",
  "hi",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "kn",
  "ko",
  "lt",
  "lv",
  "ml",
  "mr",
  "ms",
  "nl",
  "no",
  "pl",
  "pt_BR",
  "pt_PT",
  "ro",
  "ru",
  "sk",
  "sl",
  "sr",
  "sv",
  "sw",
  "ta",
  "te",
  "th",
  "tr",
  "uk",
  "vi",
  "zh_CN",
  "zh_TW",
] as const

const LOCALES_DIRECTORY = path.join(process.cwd(), "public", "_locales")
const EXTENSION_NAME_MAXIMUM_LENGTH = 75
const EXTENSION_DESCRIPTION_MAXIMUM_LENGTH = 132
const TRANSLATION_PROBE_KEYS = [
  "buttonSaveOverride",
  "footerLocalDetection",
  "optionsIntro",
] as const

type LocaleMessages = Record<
  string,
  { message: string; description?: string; placeholders?: unknown }
>

function readLocale(locale: string): LocaleMessages {
  return JSON.parse(
    readFileSync(path.join(LOCALES_DIRECTORY, locale, "messages.json"), "utf8"),
  ) as LocaleMessages
}

function placeholderSignature(message: string): string[] {
  return message.match(/\$\d+/g)?.sort() ?? []
}

describe("extension locale files", () => {
  it("contains exactly the locales supported by Chrome extensions", () => {
    const directories = readdirSync(LOCALES_DIRECTORY, {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()

    expect(directories).toEqual([...SUPPORTED_CHROME_LOCALES].sort())
  })

  it("keeps every locale key-aligned with English", () => {
    const english = readLocale("en")
    const englishKeys = Object.keys(english).sort()

    for (const locale of SUPPORTED_CHROME_LOCALES) {
      const messages = readLocale(locale)
      expect(Object.keys(messages).sort()).toEqual(englishKeys)
    }
  })

  it("keeps non-empty messages and matching numbered placeholders", () => {
    const english = readLocale("en")

    for (const locale of SUPPORTED_CHROME_LOCALES) {
      const messages = readLocale(locale)

      for (const [key, englishEntry] of Object.entries(english)) {
        const localizedEntry = messages[key]
        expect(localizedEntry.message.length, `${locale}:${key}`).toBeGreaterThan(0)
        expect(localizedEntry.message, `${locale}:${key}`).not.toContain("@@")
        expect(
          placeholderSignature(localizedEntry.message),
          `${locale}:${key}`,
        ).toEqual(placeholderSignature(englishEntry.message))
      }
    }
  })

  it("does not leave probe strings untranslated in non-English locales", () => {
    const english = readLocale("en")

    for (const locale of SUPPORTED_CHROME_LOCALES) {
      if (locale.startsWith("en")) {
        continue
      }

      const messages = readLocale(locale)

      for (const key of TRANSLATION_PROBE_KEYS) {
        expect(messages[key].message, `${locale}:${key}`).not.toBe(
          english[key].message,
        )
      }
    }
  })

  it("keeps manifest-facing strings within Chrome length limits", () => {
    for (const locale of SUPPORTED_CHROME_LOCALES) {
      const messages = readLocale(locale)
      expect(
        messages.extensionName.message.length,
        `${locale}:extensionName`,
      ).toBeLessThanOrEqual(EXTENSION_NAME_MAXIMUM_LENGTH)
      expect(
        messages.extensionDescription.message.length,
        `${locale}:extensionDescription`,
      ).toBeLessThanOrEqual(EXTENSION_DESCRIPTION_MAXIMUM_LENGTH)
    }
  })
})
