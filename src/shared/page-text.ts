import { MAX_TEXT_SAMPLE_LENGTH } from "./constants"

const EXCLUDED_TEXT_CONTAINER_SELECTOR =
  "script, style, noscript, template, svg, canvas, iframe, object, embed, [hidden], [aria-hidden='true']"

export function normalizeWhitespace(value: string): string {
  return value.replaceAll(/\s+/g, " ").trim()
}

function isUsefulTextNode(node: Node): boolean {
  if (node.nodeType !== Node.TEXT_NODE) {
    return false
  }

  const textNode = node as Text
  const parentElement = textNode.parentElement

  if (!parentElement) {
    return false
  }

  if (parentElement.closest(EXCLUDED_TEXT_CONTAINER_SELECTOR)) {
    return false
  }

  return normalizeWhitespace(textNode.textContent ?? "").length > 0
}

export function collectVisibleTextSample(
  pageDocument: Document,
  maximumLength = MAX_TEXT_SAMPLE_LENGTH,
): string {
  if (!pageDocument.body) {
    return ""
  }

  const textPieces: string[] = []
  let collectedLength = 0
  const treeWalker = pageDocument.createTreeWalker(
    pageDocument.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        return isUsefulTextNode(node)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT
      },
    },
  )

  let currentNode = treeWalker.nextNode()

  while (currentNode && collectedLength < maximumLength) {
    const normalizedText = normalizeWhitespace(currentNode.textContent ?? "")

    if (normalizedText.length > 0) {
      textPieces.push(normalizedText)
      collectedLength += normalizedText.length + 1
    }

    currentNode = treeWalker.nextNode()
  }

  return textPieces.join(" ").slice(0, maximumLength).trimEnd()
}
