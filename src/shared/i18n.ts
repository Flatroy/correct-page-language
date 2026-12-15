import englishMessages from "../../public/_locales/en/messages.json"

export type MessageKey = keyof typeof englishMessages
export type MessageSubstitution = string | number

const DEFAULT_LOCALE = "en"
const RTL_PRIMARY_LANGUAGES = new Set(["ar", "fa", "he", "ur"])

function interpolateMessage(
  message: string,
  substitutions: readonly string[],
): string {
  return message.replace(/\$(\d+)/g, (_token, index: string) => {
    const substitution = substitutions[Number(index) - 1]
    return substitution ?? ""
  })
}

function chromeMessage(
  messageName: MessageKey,
  substitutions: readonly string[],
): string {
  if (
    typeof chrome === "undefined" ||
    typeof chrome.i18n?.getMessage !== "function"
  ) {
    return ""
  }

  const localizedMessage = chrome.i18n.getMessage(messageName, substitutions)
  return typeof localizedMessage === "string" ? localizedMessage : ""
}

export function t(
  messageName: MessageKey,
  substitutions: readonly MessageSubstitution[] = [],
): string {
  const stringSubstitutions = substitutions.map(String)
  const localizedMessage = chromeMessage(messageName, stringSubstitutions)

  if (localizedMessage.length > 0) {
    return localizedMessage
  }

  return interpolateMessage(
    englishMessages[messageName].message,
    stringSubstitutions,
  )
}

export function currentUiLocale(): string {
  if (
    typeof chrome !== "undefined" &&
    typeof chrome.i18n?.getUILanguage === "function"
  ) {
    const chromeUiLanguage = chrome.i18n.getUILanguage()

    if (chromeUiLanguage.trim().length > 0) {
      return chromeUiLanguage
    }
  }

  if (typeof navigator !== "undefined" && navigator.language.trim().length > 0) {
    return navigator.language
  }

  return DEFAULT_LOCALE
}

export function applyDocumentLocale(): void {
  const locale = currentUiLocale()
  const primaryLanguage = locale.split("-")[0].toLowerCase()

  document.documentElement.lang = locale
  document.documentElement.dir = RTL_PRIMARY_LANGUAGES.has(primaryLanguage)
    ? "rtl"
    : "ltr"
}
