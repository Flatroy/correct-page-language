import { afterEach, describe, expect, it, vi } from "vitest"
import {
  createEmptyPageLanguageSnapshot,
  MESSAGE_TYPES,
} from "@/shared/messages"
import {
  activeTabTarget,
  sendToActiveTab,
} from "@/ui/action-popup/tab-messaging"

function installTabsMock(options: {
  tabs?: Array<{ id?: number; url?: string }>
  sendResponse?: unknown
  sendError?: Error
}) {
  const query = vi.fn().mockResolvedValue(options.tabs ?? [])
  const sendMessage = vi.fn().mockImplementation(() => {
    if (options.sendError) {
      return Promise.reject(options.sendError)
    }

    return Promise.resolve(options.sendResponse)
  })

  vi.stubGlobal("chrome", {
    tabs: { query, sendMessage },
  })

  return { query, sendMessage }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("activeTabTarget", () => {
  it("returns missing when there is no active tab or numeric tab id", async () => {
    installTabsMock({ tabs: [] })
    await expect(activeTabTarget()).resolves.toEqual({ status: "missing" })

    installTabsMock({ tabs: [{ url: "https://example.com" }] })
    await expect(activeTabTarget()).resolves.toEqual({ status: "missing" })
  })

  it("returns unsupported for non-web pages", async () => {
    installTabsMock({
      tabs: [{ id: 1, url: "chrome://extensions" }],
    })

    await expect(activeTabTarget()).resolves.toEqual({ status: "unsupported" })
  })

  it("returns the tab id for a normal web page", async () => {
    installTabsMock({
      tabs: [{ id: 42, url: "https://example.com/page" }],
    })

    await expect(activeTabTarget()).resolves.toEqual({
      status: "found",
      tabId: 42,
    })
  })
})

describe("sendToActiveTab", () => {
  it("sends the message to the active tab and validates the snapshot", async () => {
    const snapshot = createEmptyPageLanguageSnapshot()
    const tabsMock = installTabsMock({
      tabs: [{ id: 42, url: "https://example.com/page" }],
      sendResponse: snapshot,
    })

    await expect(
      sendToActiveTab({ type: MESSAGE_TYPES.getPageLanguageState }),
    ).resolves.toEqual({ status: "ok", snapshot })
    expect(tabsMock.sendMessage).toHaveBeenCalledWith(42, {
      type: MESSAGE_TYPES.getPageLanguageState,
    })
  })

  it("returns unavailable for malformed responses", async () => {
    installTabsMock({
      tabs: [{ id: 42, url: "https://example.com/page" }],
      sendResponse: { incomplete: true },
    })

    await expect(
      sendToActiveTab({ type: MESSAGE_TYPES.getPageLanguageState }),
    ).resolves.toEqual({ status: "unavailable" })
  })

  it("returns unavailable when the content script cannot be reached", async () => {
    installTabsMock({
      tabs: [{ id: 42, url: "https://example.com/page" }],
      sendError: new Error("Could not establish connection"),
    })

    await expect(
      sendToActiveTab({ type: MESSAGE_TYPES.getPageLanguageState }),
    ).resolves.toEqual({ status: "unavailable" })
  })

  it("returns unavailable for unsupported tabs without sending a message", async () => {
    const tabsMock = installTabsMock({
      tabs: [{ id: 42, url: "chrome://extensions" }],
    })

    await expect(
      sendToActiveTab({ type: MESSAGE_TYPES.getPageLanguageState }),
    ).resolves.toEqual({ status: "unavailable" })
    expect(tabsMock.sendMessage).not.toHaveBeenCalled()
  })
})
