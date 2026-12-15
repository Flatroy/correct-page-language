import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const LOCALES_DIRECTORY = path.join(process.cwd(), "public", "_locales")
const DESCRIPTIONS_PATH = path.join(
  process.cwd(),
  "store",
  "localized-descriptions.json",
)
const FEATURE_BULLET_COUNT = 7
const HOW_TO_STEP_COUNT = 3
const STORE_DESCRIPTION_MAXIMUM_LENGTH = 16_000

type LocalizedDescriptions = Record<string, string>
type LocaleMessages = Record<string, { message: string }>

function readDescriptions(): LocalizedDescriptions {
  return JSON.parse(readFileSync(DESCRIPTIONS_PATH, "utf8")) as LocalizedDescriptions
}

function extensionLocales(): string[] {
  return readdirSync(LOCALES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

function localizedProductName(locale: string): string {
  const messages = JSON.parse(
    readFileSync(
      path.join(LOCALES_DIRECTORY, locale, "messages.json"),
      "utf8",
    ),
  ) as LocaleMessages
  return messages.extensionName.message
}

describe("localized store descriptions", () => {
  it("covers exactly the locales shipped in the extension", () => {
    expect(Object.keys(readDescriptions()).sort()).toEqual(extensionLocales())
  })

  it("keeps descriptions within store limits and preserves markdown structure", () => {
    for (const [locale, description] of Object.entries(readDescriptions())) {
      expect(description.length, `${locale}:length`).toBeGreaterThan(0)
      expect(
        description.length,
        `${locale}:maximum-length`,
      ).toBeLessThanOrEqual(STORE_DESCRIPTION_MAXIMUM_LENGTH)
      expect(description, `${locale}:placeholder`).not.toContain("@@")
      expect(
        description.match(/^- /gm)?.length ?? 0,
        `${locale}:feature-bullets`,
      ).toBe(FEATURE_BULLET_COUNT)
      expect(
        description.match(/^\p{Decimal_Number}+\. /gmu)?.length ?? 0,
        `${locale}:how-to-steps`,
      ).toBe(HOW_TO_STEP_COUNT)
    }
  })

  it("uses the localized extension name in every localized description", () => {
    for (const [locale, description] of Object.entries(readDescriptions())) {
      expect(description, `${locale}:extension-name`).toContain(
        localizedProductName(locale),
      )
    }
  })
})
