import { afterEach, describe, expect, it, vi } from "vitest"
import { createApp, nextTick } from "vue"
import PopupApp from "@/ui/action-popup/app.vue"
import {
  createEmptyPageLanguageSnapshot,
  MESSAGE_TYPES,
  type ContentScriptMessage,
  type PageLanguageSnapshot,
} from "@/shared/messages"
import { STORAGE_KEYS } from "@/shared/constants"

function snapshotForTest(): PageLanguageSnapshot {
  return {
    ...createEmptyPageLanguageSnapshot(),
    supportedPage: true,
    hostname: "example.com",
    url: "https://example.com/article",
    originalDeclaredLanguage: "en",
    currentHtmlLanguage: "fr",
    detection: {
      status: "detected",
      language: "fr",
      percentage: 94,
      reliable: true,
    },
    correction: {
      action: "apply",
      language: "fr",
      reason: "detected-language",
      percentage: 94,
    },
    textSampleLength: 500,
    lastDetectionAt: 1,
  }
}

function installPopupChromeMock() {
  let snapshot = snapshotForTest()
  const storageData: Record<string, unknown> = {}
  const sentMessages: ContentScriptMessage[] = []
  const openOptionsPage = vi.fn().mockResolvedValue(undefined)

  vi.stubGlobal("chrome", {
    tabs: {
      query: vi
        .fn()
        .mockResolvedValue([{ id: 42, url: "https://example.com/article" }]),
      sendMessage: vi.fn(
        async (_tabId: number, message: ContentScriptMessage) => {
          sentMessages.push(message)

          if (message.type === MESSAGE_TYPES.setManualLanguage) {
            snapshot = {
              ...snapshot,
              manualOverrideLanguage: message.language,
              currentHtmlLanguage: message.language,
              correction: {
                action: "apply",
                language: message.language,
                reason: "manual-override",
                percentage: 100,
              },
            }
          }

          if (message.type === MESSAGE_TYPES.clearManualLanguage) {
            snapshot = {
              ...snapshot,
              manualOverrideLanguage: "",
            }
          }

          return snapshot
        },
      ),
    },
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
    runtime: { openOptionsPage },
  })

  return { storageData, sentMessages, openOptionsPage }
}

async function flushUi(rounds = 20): Promise<void> {
  for (let index = 0; index < rounds; index += 1) {
    await Promise.resolve()
  }
  await nextTick()
}

function mountPopup() {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const app = createApp(PopupApp)
  app.mount(container)
  return { app, container }
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === text,
  )

  if (!button) {
    throw new Error(`Button not found: ${text}`)
  }

  return button
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ""
})

describe("action popup", () => {
  it("shows declared, current, detected, and correction state", async () => {
    installPopupChromeMock()
    const { app, container } = mountPopup()
    await flushUi()

    expect(container.textContent).toContain("example.com")
    expect(container.textContent).toContain("English (en)")
    expect(container.textContent).toContain("French (fr)")
    expect(container.textContent).toContain("Detected correction: French (fr)")

    app.unmount()
  })

  it("sends a manual override when the user saves a selected language", async () => {
    const chromeMock = installPopupChromeMock()
    const { app, container } = mountPopup()
    await flushUi()

    const select =
      container.querySelector<HTMLSelectElement>("#language-select")
    expect(select).not.toBeNull()
    select!.value = "de"
    select!.dispatchEvent(new Event("change"))
    await flushUi()

    const saveButton = buttonByText(container, "Save language override")
    expect(saveButton.disabled).toBe(false)
    saveButton.click()
    await flushUi()

    expect(chromeMock.sentMessages).toContainEqual({
      type: MESSAGE_TYPES.setManualLanguage,
      language: "de",
    })
    expect(container.textContent).toContain("Manual language override: German (de)")

    app.unmount()
  })

  it("uses a custom language tag instead of the select value", async () => {
    const chromeMock = installPopupChromeMock()
    const { app, container } = mountPopup()
    await flushUi()

    const select =
      container.querySelector<HTMLSelectElement>("#language-select")
    const customInput =
      container.querySelector<HTMLInputElement>("#custom-language")
    select!.value = "de"
    select!.dispatchEvent(new Event("change"))
    customInput!.value = "uk"
    customInput!.dispatchEvent(new Event("input"))
    await flushUi()

    buttonByText(container, "Save language override").click()
    await flushUi()

    expect(chromeMock.sentMessages).toContainEqual({
      type: MESSAGE_TYPES.setManualLanguage,
      language: "uk",
    })

    app.unmount()
  })

  it("persists settings when a checkbox changes", async () => {
    const chromeMock = installPopupChromeMock()
    const { app, container } = mountPopup()
    await flushUi()

    const enabledCheckbox = container.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    )
    expect(enabledCheckbox).not.toBeNull()
    enabledCheckbox!.click()
    await flushUi()

    expect(chromeMock.storageData[STORAGE_KEYS.settings]).toMatchObject({
      enabled: false,
    })

    app.unmount()
  })

  it("opens the options page", async () => {
    const chromeMock = installPopupChromeMock()
    const { app, container } = mountPopup()
    await flushUi()

    buttonByText(container, "Options").click()
    await flushUi()

    expect(chromeMock.openOptionsPage).toHaveBeenCalled()

    app.unmount()
  })
})
