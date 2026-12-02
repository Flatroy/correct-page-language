import { isSupportedPageUrl } from "@/shared/host"
import {
  isPageLanguageSnapshot,
  type ContentScriptMessage,
  type PageLanguageSnapshot,
} from "@/shared/messages"

export type ActiveTabTarget =
  | { status: "found"; tabId: number }
  | { status: "missing" }
  | { status: "unsupported" }

export type MessageResult =
  { status: "ok"; snapshot: PageLanguageSnapshot } | { status: "unavailable" }

export async function activeTabTarget(): Promise<ActiveTabTarget> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const activeTab = tabs[0]

  if (!activeTab || typeof activeTab.id !== "number") {
    return { status: "missing" }
  }

  if (typeof activeTab.url !== "string" || !isSupportedPageUrl(activeTab.url)) {
    return { status: "unsupported" }
  }

  return { status: "found", tabId: activeTab.id }
}

export async function sendToActiveTab(
  message: ContentScriptMessage,
): Promise<MessageResult> {
  try {
    const target = await activeTabTarget()

    if (target.status !== "found") {
      return { status: "unavailable" }
    }

    const response: unknown = await chrome.tabs.sendMessage(
      target.tabId,
      message,
    )

    if (!isPageLanguageSnapshot(response)) {
      return { status: "unavailable" }
    }

    return { status: "ok", snapshot: response }
  } catch {
    return { status: "unavailable" }
  }
}
