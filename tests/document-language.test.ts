import { describe, expect, it } from "vitest"
import { UNDETERMINED_LANGUAGE } from "@/shared/constants"
import {
  applyHtmlLanguage,
  readHtmlLanguage,
  readHtmlLanguageState,
  restoreHtmlLanguage,
} from "@/shared/document-language"

function htmlDocument(languageAttribute = ""): Document {
  const pageDocument = document.implementation.createHTMLDocument("test")

  if (languageAttribute.length > 0) {
    pageDocument.documentElement.setAttribute("lang", languageAttribute)
  } else {
    pageDocument.documentElement.removeAttribute("lang")
  }

  return pageDocument
}

describe("readHtmlLanguageState", () => {
  it("reads and canonicalizes a present lang attribute", () => {
    expect(readHtmlLanguageState(htmlDocument("EN_us"))).toEqual({
      language: "en-US",
      hadAttribute: true,
      attributeValue: "EN_us",
    })
  })

  it("reports an absent or empty lang attribute as undetermined", () => {
    expect(readHtmlLanguageState(htmlDocument())).toEqual({
      language: UNDETERMINED_LANGUAGE,
      hadAttribute: false,
      attributeValue: "",
    })
  })
})

describe("readHtmlLanguage", () => {
  it("returns only the canonical language", () => {
    expect(readHtmlLanguage(htmlDocument("fr"))).toBe("fr")
  })
})

describe("applyHtmlLanguage", () => {
  it("writes a canonical language to the html element", () => {
    const pageDocument = htmlDocument("en")
    expect(applyHtmlLanguage(pageDocument, "PT_br")).toBe(true)
    expect(pageDocument.documentElement.getAttribute("lang")).toBe("pt-BR")
  })

  it("rejects unusable language tags without changing the document", () => {
    const pageDocument = htmlDocument("en")
    expect(applyHtmlLanguage(pageDocument, "!!!")).toBe(false)
    expect(pageDocument.documentElement.getAttribute("lang")).toBe("en")
  })
})

describe("restoreHtmlLanguage", () => {
  it("restores a canonical original language", () => {
    const pageDocument = htmlDocument("en")
    applyHtmlLanguage(pageDocument, "fr")

    expect(
      restoreHtmlLanguage(pageDocument, {
        language: "en-US",
        hadAttribute: true,
        attributeValue: "en-US",
      }),
    ).toBe(true)
    expect(pageDocument.documentElement.getAttribute("lang")).toBe("en-US")
  })

  it("preserves the exact original attribute value", () => {
    const pageDocument = htmlDocument("en")
    applyHtmlLanguage(pageDocument, "fr")

    expect(
      restoreHtmlLanguage(pageDocument, {
        language: "en-US",
        hadAttribute: true,
        attributeValue: "EN_us",
      }),
    ).toBe(true)
    expect(pageDocument.documentElement.getAttribute("lang")).toBe("EN_us")
  })

  it("removes the lang attribute when the original document did not have one", () => {
    const pageDocument = htmlDocument("en")
    expect(
      restoreHtmlLanguage(pageDocument, {
        language: "und",
        hadAttribute: false,
        attributeValue: "",
      }),
    ).toBe(true)
    expect(pageDocument.documentElement.hasAttribute("lang")).toBe(false)
  })
})
