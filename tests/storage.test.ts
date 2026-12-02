import { afterEach, describe, expect, it, vi } from "vitest"
import { MAX_REMEMBERED_SITES, STORAGE_KEYS } from "@/shared/constants"
import { DEFAULT_SETTINGS } from "@/shared/settings"
import {
  clearManualOverride,
  clearRememberedLanguages,
  defaultExtensionStorage,
  loadExtensionStorage,
  manualLanguageForHost,
  rememberDetectedLanguage,
  rememberedLanguageForHost,
  removeRememberedLanguage,
  saveManualOverride,
  saveSettings,
} from "@/shared/storage"

function installStorageMock(initialValues: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { ...initialValues }
  const get = vi.fn(async (keys: string[]) => {
    return Object.fromEntries(
      keys
        .map((key) => [key, data[key]])
        .filter(([, value]) => value !== undefined),
    )
  })
  const set = vi.fn(async (values: Record<string, unknown>) => {
    Object.assign(data, values)
  })

  vi.stubGlobal("chrome", {
    storage: {
      local: { get, set },
    },
  })

  return { data, get, set }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("loadExtensionStorage", () => {
  it("returns defaults for empty storage", async () => {
    installStorageMock()

    await expect(loadExtensionStorage()).resolves.toEqual({
      settings: DEFAULT_SETTINGS,
      manualOverrides: {},
      detectedMemory: {},
    })
  })

  it("normalizes malformed values before they enter the extension", async () => {
    installStorageMock({
      [STORAGE_KEYS.settings]: {
        enabled: false,
        minimumPercentage: 500,
      },
      [STORAGE_KEYS.manualOverrides]: {
        "EXAMPLE.com": { language: "FR", updatedAt: 1 },
        invalid: { language: "!!!", updatedAt: 1 },
      },
      [STORAGE_KEYS.detectedMemory]: "bad-value",
    })

    await expect(loadExtensionStorage()).resolves.toEqual({
      settings: {
        ...DEFAULT_SETTINGS,
        enabled: false,
        minimumPercentage: 100,
      },
      manualOverrides: {
        "example.com": { language: "fr", updatedAt: 1 },
      },
      detectedMemory: {},
    })
  })
})

describe("saveSettings", () => {
  it("stores normalized settings", async () => {
    const storage = installStorageMock()

    await saveSettings({
      enabled: false,
      automaticDetection: false,
      rememberDetected: false,
      minimumPercentage: 500,
    })

    expect(storage.data[STORAGE_KEYS.settings]).toEqual({
      enabled: false,
      automaticDetection: false,
      rememberDetected: false,
      minimumPercentage: 100,
    })
  })
})

describe("manual override storage", () => {
  it("saves a canonical override for a normalized host", async () => {
    const storage = installStorageMock()

    await saveManualOverride("EXAMPLE.com.", "PT_br")

    const overrides = storage.data[STORAGE_KEYS.manualOverrides] as Record<
      string,
      { language: string; updatedAt: number }
    >
    expect(overrides["example.com"].language).toBe("pt-BR")
    expect(overrides["example.com"].updatedAt).toBeGreaterThan(0)
  })

  it("clears only the requested override", async () => {
    const storage = installStorageMock({
      [STORAGE_KEYS.manualOverrides]: {
        "example.com": { language: "fr", updatedAt: 1 },
        "other.example": { language: "de", updatedAt: 2 },
      },
    })

    await clearManualOverride("EXAMPLE.com.")

    expect(storage.data[STORAGE_KEYS.manualOverrides]).toEqual({
      "other.example": { language: "de", updatedAt: 2 },
    })
  })
})

describe("detected memory storage", () => {
  it("remembers a detected language", async () => {
    const storage = installStorageMock()

    await rememberDetectedLanguage("example.com", "fr", "en")

    const memory = storage.data[STORAGE_KEYS.detectedMemory] as Record<
      string,
      { language: string; updatedAt: number }
    >
    expect(memory["example.com"].language).toBe("fr")
  })

  it("prunes the oldest remembered sites at the storage limit", async () => {
    const initialMemory = Object.fromEntries(
      Array.from({ length: MAX_REMEMBERED_SITES }, (_, index) => [
        `site-${index}.example`,
        { language: "de", declaredLanguage: "en", updatedAt: index + 1 },
      ]),
    )
    const storage = installStorageMock({
      [STORAGE_KEYS.detectedMemory]: initialMemory,
    })

    await rememberDetectedLanguage("new.example", "fr", "en")

    const memory = storage.data[STORAGE_KEYS.detectedMemory] as Record<
      string,
      { language: string; updatedAt: number }
    >
    expect(Object.keys(memory)).toHaveLength(MAX_REMEMBERED_SITES)
    expect(memory["site-0.example"]).toBeUndefined()
    expect(memory["new.example"].language).toBe("fr")
  })

  it("removes one remembered site", async () => {
    const storage = installStorageMock({
      [STORAGE_KEYS.detectedMemory]: {
        "example.com": { language: "fr", declaredLanguage: "en", updatedAt: 1 },
      },
    })

    await removeRememberedLanguage("example.com")

    expect(storage.data[STORAGE_KEYS.detectedMemory]).toEqual({})
  })

  it("clears all remembered sites", async () => {
    const storage = installStorageMock({
      [STORAGE_KEYS.detectedMemory]: {
        "example.com": { language: "fr", declaredLanguage: "en", updatedAt: 1 },
      },
    })

    await clearRememberedLanguages()

    expect(storage.data[STORAGE_KEYS.detectedMemory]).toEqual({})
  })
})

describe("storage defaults and host lookups", () => {
  it("creates independent default storage data", () => {
    const first = defaultExtensionStorage()
    first.settings.enabled = false
    first.manualOverrides["example.com"] = { language: "fr", updatedAt: 1 }

    const second = defaultExtensionStorage()
    expect(second.settings.enabled).toBe(DEFAULT_SETTINGS.enabled)
    expect(second.manualOverrides).toEqual({})
  })

  it("looks up manual and remembered languages by normalized host", () => {
    const storageData = defaultExtensionStorage()
    storageData.manualOverrides["example.com"] = {
      language: "fr",
      updatedAt: 1,
    }
    storageData.detectedMemory["example.com"] = {
      language: "de",
      declaredLanguage: "en",
      updatedAt: 1,
    }

    expect(manualLanguageForHost(storageData, "EXAMPLE.com.")).toBe("fr")
    expect(
      rememberedLanguageForHost(storageData, "EXAMPLE.com.", "en-US"),
    ).toBe("de")
    expect(manualLanguageForHost(storageData, "missing.example")).toBe("")
  })
})
