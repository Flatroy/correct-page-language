import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { STORAGE_KEYS } from "@/shared/constants"
import { MESSAGE_TYPES } from "@/shared/messages"

const frenchText =
  "Bonjour tout le monde. Ceci est une page écrite en français avec assez de texte pour permettre la détection automatique de la langue. ".repeat(
    3,
  )

type RuntimeListener = (
  message: unknown,
  sender: unknown,
  sendResponse: (response: unknown) => void,
) => boolean | void

function installChromeMock(options: {
  initialStorage?: Record<string, unknown>
  detectedLanguage?: string
  detectedPercentage?: number
  reliable?: boolean
}) {
  const data: Record<string, unknown> = { ...(options.initialStorage ?? {}) }
  const runtimeListeners: RuntimeListener[] = []
  const storageListeners: Array<(...args: unknown[]) => void> = []
  const detectLanguage = vi.fn().mockResolvedValue({
    isReliable: options.reliable ?? true,
    languages: [
      {
        language: options.detectedLanguage ?? "fr",
        percentage: options.detectedPercentage ?? 95,
      },
    ],
  })

  vi.stubGlobal("chrome", {
    i18n: { detectLanguage },
    runtime: {
      onMessage: {
        addListener: vi.fn((listener: RuntimeListener) => {
          runtimeListeners.push(listener)
        }),
      },
    },
    storage: {
      local: {
        get: vi.fn(async (keys: string[]) =>
          Object.fromEntries(
            keys
              .map((key) => [key, data[key]])
              .filter(([, value]) => value !== undefined),
          ),
        ),
        set: vi.fn(async (values: Record<string, unknown>) => {
          Object.assign(data, values)
        }),
      },
      onChanged: {
        addListener: vi.fn((listener: (...args: unknown[]) => void) => {
          storageListeners.push(listener)
        }),
      },
    },
  })

  return { data, detectLanguage, runtimeListeners, storageListeners }
}

async function flushPromises(rounds = 20): Promise<void> {
  for (let index = 0; index < rounds; index += 1) {
    await Promise.resolve()
  }
}

async function importContentScript(): Promise<void> {
  vi.resetModules()
  await import("@/content-script/index")
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers()
  window.history.pushState({}, "", "https://example.com/article")
  document.documentElement.setAttribute("lang", "en")
  document.body.innerHTML = `<main><article>${frenchText}</article></main>`
})

afterEach(async () => {
  await vi.advanceTimersByTimeAsync(13_000)
  await flushPromises()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute("lang")
  document.body.innerHTML = ""
})

describe("content script integration", () => {
  it("detects the real page language, corrects the html lang attribute, and remembers it", async () => {
    const chromeMock = installChromeMock({ detectedLanguage: "fr" })

    await importContentScript()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(document.documentElement.getAttribute("lang")).toBe("fr")

    const memory = chromeMock.data[STORAGE_KEYS.detectedMemory] as Record<
      string,
      { language: string }
    >
    expect(memory["example.com"].language).toBe("fr")
  })

  it("uses a manual override instead of the detected language", async () => {
    const chromeMock = installChromeMock({
      detectedLanguage: "fr",
      initialStorage: {
        [STORAGE_KEYS.manualOverrides]: {
          "example.com": { language: "de", updatedAt: 1 },
        },
      },
    })

    await importContentScript()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(document.documentElement.getAttribute("lang")).toBe("de")
    expect(chromeMock.data[STORAGE_KEYS.detectedMemory]).toBeUndefined()
  })

  it("restores the declared language and removes wrong memory when detection proves the page was already correct", async () => {
    document.body.innerHTML =
      "<main><article>Hello world. This page is written in English and contains enough text for language detection to run.</article></main>"
    const chromeMock = installChromeMock({
      detectedLanguage: "en",
      initialStorage: {
        [STORAGE_KEYS.detectedMemory]: {
          "example.com": {
            language: "fr",
            declaredLanguage: "en",
            updatedAt: 1,
          },
        },
      },
    })

    await importContentScript()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(document.documentElement.getAttribute("lang")).toBe("en")
    expect(chromeMock.data[STORAGE_KEYS.detectedMemory]).toEqual({})
  })

  it("does not apply remembered language when the site's declared language has changed", async () => {
    document.documentElement.setAttribute("lang", "fr")
    installChromeMock({
      detectedLanguage: "fr",
      initialStorage: {
        [STORAGE_KEYS.detectedMemory]: {
          "example.com": {
            language: "de",
            declaredLanguage: "en",
            updatedAt: 1,
          },
        },
      },
    })

    await importContentScript()

    expect(document.documentElement.getAttribute("lang")).toBe("fr")
  })

  it("remembers corrections for pages that had no declared language", async () => {
    document.documentElement.removeAttribute("lang")
    const chromeMock = installChromeMock({ detectedLanguage: "fr" })

    await importContentScript()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(document.documentElement.getAttribute("lang")).toBe("fr")
    const memory = chromeMock.data[STORAGE_KEYS.detectedMemory] as Record<
      string,
      { language: string; declaredLanguage: string }
    >
    expect(memory["example.com"]).toMatchObject({
      language: "fr",
      declaredLanguage: "und",
    })
  })

  it("restores the original language when a manual override is cleared and no correction remains", async () => {
    const chromeMock = installChromeMock({
      detectedLanguage: "fr",
      reliable: false,
      initialStorage: {
        [STORAGE_KEYS.manualOverrides]: {
          "example.com": { language: "de", updatedAt: 1 },
        },
      },
    })

    await importContentScript()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(document.documentElement.getAttribute("lang")).toBe("de")

    const sendResponse = vi.fn()
    chromeMock.runtimeListeners[0](
      { type: MESSAGE_TYPES.clearManualLanguage },
      {},
      sendResponse,
    )
    await flushPromises()

    expect(document.documentElement.getAttribute("lang")).toBe("en")
  })

  it("handles a manual override message and returns the updated page state", async () => {
    const chromeMock = installChromeMock({ detectedLanguage: "fr" })

    await importContentScript()
    expect(chromeMock.runtimeListeners).toHaveLength(1)

    const sendResponse = vi.fn()
    const accepted = chromeMock.runtimeListeners[0](
      { type: MESSAGE_TYPES.setManualLanguage, language: "uk" },
      {},
      sendResponse,
    )

    expect(accepted).toBe(true)
    await flushPromises()

    expect(document.documentElement.getAttribute("lang")).toBe("uk")
    expect(sendResponse).toHaveBeenCalled()
    const snapshot = sendResponse.mock.calls[0][0] as {
      manualOverrideLanguage: string
      currentHtmlLanguage: string
    }
    expect(snapshot.manualOverrideLanguage).toBe("uk")
    expect(snapshot.currentHtmlLanguage).toBe("uk")
  })
})
