import { afterEach, describe, expect, it, vi } from "vitest"
import { createApp, nextTick } from "vue"
import OptionsApp from "@/ui/options-page/app.vue"
import { STORAGE_KEYS } from "@/shared/constants"
import { DEFAULT_SETTINGS } from "@/shared/settings"

function installOptionsChromeMock() {
  const storageData: Record<string, unknown> = {
    [STORAGE_KEYS.settings]: { ...DEFAULT_SETTINGS },
    [STORAGE_KEYS.manualOverrides]: {
      "example.com": { language: "fr", updatedAt: 100 },
    },
    [STORAGE_KEYS.detectedMemory]: {
      "memory.example": {
        language: "de",
        declaredLanguage: "en",
        updatedAt: 200,
      },
    },
  }

  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: vi.fn(async (keys: string[]) =>
          Object.fromEntries(
            keys
              .map((key) => [key, storageData[key]])
              .filter(([, value]) => value !== undefined),
          ),
        ),
        set: vi.fn(async (values: Record<string, unknown>) => {
          Object.assign(storageData, values)
        }),
      },
    },
  })

  return { storageData }
}

async function flushUi(rounds = 20): Promise<void> {
  for (let index = 0; index < rounds; index += 1) {
    await Promise.resolve()
  }
  await nextTick()
}

function mountOptions() {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const app = createApp(OptionsApp)
  app.mount(container)
  return { app, container }
}

function rowContaining(
  container: HTMLElement,
  text: string,
): HTMLTableRowElement {
  const row = Array.from(container.querySelectorAll("tr")).find((candidate) =>
    candidate.textContent?.includes(text),
  )

  if (!row) {
    throw new Error(`Row not found: ${text}`)
  }

  return row
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ""
})

describe("options page", () => {
  it("shows manual overrides and remembered corrections", async () => {
    installOptionsChromeMock()
    const { app, container } = mountOptions()
    await flushUi()

    expect(container.textContent).toContain("example.com")
    expect(container.textContent).toContain("French (fr)")
    expect(container.textContent).toContain("memory.example")
    expect(container.textContent).toContain("German (de)")
    expect(container.textContent).toContain("English (en)")

    app.unmount()
  })

  it("persists changed settings", async () => {
    const chromeMock = installOptionsChromeMock()
    const { app, container } = mountOptions()
    await flushUi()

    const automaticDetectionCheckbox = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    )[1]
    automaticDetectionCheckbox.click()
    await flushUi()

    expect(chromeMock.storageData[STORAGE_KEYS.settings]).toMatchObject({
      automaticDetection: false,
    })

    app.unmount()
  })

  it("removes a manual override", async () => {
    const chromeMock = installOptionsChromeMock()
    const { app, container } = mountOptions()
    await flushUi()

    const row = rowContaining(container, "example.com")
    row.querySelector<HTMLButtonElement>("button")!.click()
    await flushUi()

    expect(chromeMock.storageData[STORAGE_KEYS.manualOverrides]).toEqual({})

    app.unmount()
  })

  it("removes one remembered correction", async () => {
    const chromeMock = installOptionsChromeMock()
    const { app, container } = mountOptions()
    await flushUi()

    const row = rowContaining(container, "memory.example")
    row.querySelector<HTMLButtonElement>("button")!.click()
    await flushUi()

    expect(chromeMock.storageData[STORAGE_KEYS.detectedMemory]).toEqual({})

    app.unmount()
  })

  it("clears remembered corrections only after confirmation", async () => {
    const chromeMock = installOptionsChromeMock()
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
    const { app, container } = mountOptions()
    await flushUi()

    const clearButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Clear all",
    )
    expect(clearButton).toBeDefined()
    clearButton!.click()
    await flushUi()

    expect(confirmSpy).toHaveBeenCalled()
    expect(chromeMock.storageData[STORAGE_KEYS.detectedMemory]).toEqual({})

    app.unmount()
  })
})
