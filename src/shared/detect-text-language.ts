import {
  createEmptyInputDetection,
  createUnavailableDetection,
  normalizeChromeDetection,
  type DetectionResult,
} from "./detection"
import { normalizeWhitespace } from "./page-text"

export async function detectTextLanguage(
  text: string,
): Promise<DetectionResult> {
  if (normalizeWhitespace(text).length === 0) {
    return createEmptyInputDetection()
  }

  if (
    typeof chrome === "undefined" ||
    !chrome.i18n ||
    typeof chrome.i18n.detectLanguage !== "function"
  ) {
    return createUnavailableDetection()
  }

  try {
    const detection = await chrome.i18n.detectLanguage(text)
    return normalizeChromeDetection(detection)
  } catch (error) {
    console.warn(
      "Correct Page Language: Chrome language detection failed",
      error,
    )
    return createUnavailableDetection()
  }
}
