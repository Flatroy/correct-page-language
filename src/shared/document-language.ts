import { UNDETERMINED_LANGUAGE } from "./constants"
import { canonicalLanguageTag, isUsableLanguageTag } from "./language"

export interface HtmlLanguageState {
  language: string
  hadAttribute: boolean
  attributeValue: string
}

export function readHtmlLanguageState(
  pageDocument: Document,
): HtmlLanguageState {
  const documentElement = pageDocument.documentElement

  if (!documentElement) {
    return {
      language: UNDETERMINED_LANGUAGE,
      hadAttribute: false,
      attributeValue: "",
    }
  }

  const rawLanguage = documentElement.getAttribute("lang")

  if (rawLanguage === null || rawLanguage.trim().length === 0) {
    return {
      language: UNDETERMINED_LANGUAGE,
      hadAttribute: false,
      attributeValue: "",
    }
  }

  return {
    language: canonicalLanguageTag(rawLanguage),
    hadAttribute: true,
    attributeValue: rawLanguage,
  }
}

export function readHtmlLanguage(pageDocument: Document): string {
  return readHtmlLanguageState(pageDocument).language
}

export function applyHtmlLanguage(
  pageDocument: Document,
  language: string,
): boolean {
  if (!isUsableLanguageTag(language) || !pageDocument.documentElement) {
    return false
  }

  pageDocument.documentElement.setAttribute(
    "lang",
    canonicalLanguageTag(language),
  )
  return true
}

export function restoreHtmlLanguage(
  pageDocument: Document,
  originalState: HtmlLanguageState,
): boolean {
  if (!pageDocument.documentElement) {
    return false
  }

  if (originalState.hadAttribute) {
    pageDocument.documentElement.setAttribute(
      "lang",
      originalState.attributeValue,
    )
    return true
  }

  pageDocument.documentElement.removeAttribute("lang")
  return true
}
