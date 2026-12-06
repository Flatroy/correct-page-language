import {
  DETECTION_DEBOUNCE_MS,
  DETECTION_OBSERVER_TIMEOUT_MS,
  MINIMUM_DETECTION_TEXT_LENGTH,
  STORAGE_KEYS,
  UNDETERMINED_LANGUAGE,
} from "@/shared/constants"
import {
  createNotRunCorrection,
  decideLanguageCorrection,
  type CorrectionDecision,
} from "@/shared/correction"
import { detectTextLanguage } from "@/shared/detect-text-language"
import {
  createEmptyInputDetection,
  createNotRunDetection,
  type DetectionResult,
} from "@/shared/detection"
import {
  applyHtmlLanguage,
  readHtmlLanguage,
  readHtmlLanguageState,
  restoreHtmlLanguage,
  type HtmlLanguageState,
} from "@/shared/document-language"
import { isSupportedPageUrl, normalizeHostName } from "@/shared/host"
import {
  MESSAGE_TYPES,
  parseContentScriptMessage,
  type PageLanguageSnapshot,
} from "@/shared/messages"
import { collectVisibleTextSample } from "@/shared/page-text"
import { canonicalLanguageTag, isUsableLanguageTag } from "@/shared/language"
import {
  defaultExtensionStorage,
  loadExtensionStorage,
  manualLanguageForHost,
  rememberDetectedLanguage,
  removeRememberedLanguage,
  rememberedLanguageForHost,
  saveManualOverride,
  clearManualOverride,
  type ExtensionStorageData,
} from "@/shared/storage"

const hostname = normalizeHostName(window.location.hostname)
const supportedPage = isSupportedPageUrl(window.location.href)

let storageData = defaultExtensionStorage()
let detection: DetectionResult = createNotRunDetection()
let correction: CorrectionDecision = createNotRunCorrection()
let originalLanguageState: HtmlLanguageState = {
  language: UNDETERMINED_LANGUAGE,
  hadAttribute: false,
  attributeValue: "",
}
let originalLanguageCaptured = false
let textSampleLength = 0
let lastDetectionAt = 0
let detectionTimerId = 0
let observerTimeoutId = 0
let detectionInProgress = false
let observerActive = false
let languageModifiedByExtension = false
let appliedCorrectionReason: AppliedCorrectionReason = ""

type AppliedCorrectionReason =
  "" | "manual-override" | "remembered-language" | "detected-language"

const detectionObserver = new MutationObserver(() => {
  scheduleDetection()
})

function captureOriginalLanguage(): void {
  if (originalLanguageCaptured || !document.documentElement) {
    return
  }

  originalLanguageState = readHtmlLanguageState(document)
  originalLanguageCaptured = true
}

function waitForDocumentElement(): Promise<void> {
  if (document.documentElement) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const documentElementObserver = new MutationObserver(() => {
      if (document.documentElement) {
        documentElementObserver.disconnect()
        resolve()
      }
    })

    documentElementObserver.observe(document, { childList: true })
  })
}

function correctionInput() {
  return {
    extensionEnabled: storageData.settings.enabled,
    automaticDetectionEnabled: storageData.settings.automaticDetection,
    declaredLanguage: originalLanguageState.language,
    manualOverrideLanguage: manualLanguageForHost(storageData, hostname),
    rememberedLanguage: rememberedLanguageForHost(
      storageData,
      hostname,
      originalLanguageState.language,
    ),
    minimumPercentage: storageData.settings.minimumPercentage,
    detection,
  }
}

function restoreOriginalLanguageIfModified(): void {
  if (!languageModifiedByExtension) {
    return
  }

  if (restoreHtmlLanguage(document, originalLanguageState)) {
    languageModifiedByExtension = false
    appliedCorrectionReason = ""
  }
}

function applyCorrectionDecision(decision: CorrectionDecision): void {
  if (decision.action === "apply") {
    if (applyHtmlLanguage(document, decision.language)) {
      languageModifiedByExtension = true
      appliedCorrectionReason = decision.reason
    }
    return
  }

  if (
    decision.reason === "already-correct" ||
    decision.reason === "extension-disabled" ||
    decision.reason === "automatic-detection-disabled"
  ) {
    restoreOriginalLanguageIfModified()
  }
}

async function refreshStorageAndApplyStoredCorrection(): Promise<void> {
  storageData = await loadExtensionStorage()
  correction = decideLanguageCorrection(correctionInput())
  applyCorrectionDecision(correction)
}

function scheduleDetection(): void {
  if (
    !storageData.settings.enabled ||
    !storageData.settings.automaticDetection
  ) {
    return
  }

  if (detectionTimerId !== 0) {
    window.clearTimeout(detectionTimerId)
  }

  detectionTimerId = window.setTimeout(() => {
    detectionTimerId = 0
    void detectAndCorrectPageLanguage(false)
  }, DETECTION_DEBOUNCE_MS)
}

function stopDetectionObserver(): void {
  if (observerTimeoutId !== 0) {
    window.clearTimeout(observerTimeoutId)
    observerTimeoutId = 0
  }

  if (observerActive) {
    detectionObserver.disconnect()
    observerActive = false
  }
}

function startDetectionObserver(): void {
  if (observerActive) {
    return
  }

  detectionObserver.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  observerActive = true
  observerTimeoutId = window.setTimeout(
    stopDetectionObserver,
    DETECTION_OBSERVER_TIMEOUT_MS,
  )
}

async function detectAndCorrectPageLanguage(force: boolean): Promise<void> {
  if (!supportedPage || detectionInProgress) {
    return
  }

  detectionInProgress = true

  try {
    await waitForDocumentElement()
    captureOriginalLanguage()
    storageData = await loadExtensionStorage()

    if (
      !storageData.settings.enabled ||
      !storageData.settings.automaticDetection
    ) {
      correction = decideLanguageCorrection(correctionInput())
      return
    }

    const textSample = collectVisibleTextSample(document)
    textSampleLength = textSample.length

    if (
      !force &&
      document.readyState === "loading" &&
      textSample.length < MINIMUM_DETECTION_TEXT_LENGTH
    ) {
      return
    }

    detection =
      textSample.length === 0
        ? createEmptyInputDetection()
        : await detectTextLanguage(textSample)
    lastDetectionAt = Date.now()
    correction = decideLanguageCorrection(correctionInput())
    applyCorrectionDecision(correction)

    if (
      correction.action === "apply" &&
      correction.reason === "detected-language" &&
      storageData.settings.rememberDetected &&
      manualLanguageForHost(storageData, hostname) === ""
    ) {
      await rememberDetectedLanguage(
        hostname,
        correction.language,
        originalLanguageState.language,
      )
      storageData = await loadExtensionStorage()
    }

    if (
      correction.action === "keep" &&
      correction.reason === "already-correct" &&
      rememberedLanguageForHost(
        storageData,
        hostname,
        originalLanguageState.language,
      ) !== ""
    ) {
      await removeRememberedLanguage(hostname)
      storageData = await loadExtensionStorage()
    }
  } finally {
    detectionInProgress = false
  }
}

function createSnapshot(): PageLanguageSnapshot {
  return {
    supportedPage,
    hostname,
    url: window.location.href,
    originalDeclaredLanguage: originalLanguageState.language,
    currentHtmlLanguage: readHtmlLanguage(document),
    manualOverrideLanguage: manualLanguageForHost(storageData, hostname),
    rememberedLanguage: rememberedLanguageForHost(
      storageData,
      hostname,
      originalLanguageState.language,
    ),
    detection,
    correction,
    settings: storageData.settings,
    textSampleLength,
    lastDetectionAt,
  }
}

async function handleMessage(
  message: ReturnType<typeof parseContentScriptMessage>,
): Promise<PageLanguageSnapshot> {
  if (message.type === MESSAGE_TYPES.setManualLanguage) {
    const language = canonicalLanguageTag(message.language)

    if (isUsableLanguageTag(language)) {
      await saveManualOverride(hostname, language)
    }

    await refreshStorageAndApplyStoredCorrection()
    return createSnapshot()
  }

  if (message.type === MESSAGE_TYPES.clearManualLanguage) {
    await clearManualOverride(hostname)
    await refreshStorageAndApplyStoredCorrection()
    await detectAndCorrectPageLanguage(true)

    if (
      appliedCorrectionReason === "manual-override" &&
      correction.action === "keep"
    ) {
      restoreOriginalLanguageIfModified()
    }

    return createSnapshot()
  }

  if (message.type === MESSAGE_TYPES.detectNow) {
    await refreshStorageAndApplyStoredCorrection()
    await detectAndCorrectPageLanguage(true)
    return createSnapshot()
  }

  if (message.type === MESSAGE_TYPES.getPageLanguageState) {
    storageData = await loadExtensionStorage()
    return createSnapshot()
  }

  return createSnapshot()
}

chrome.runtime.onMessage.addListener((rawMessage, _sender, sendResponse) => {
  const message = parseContentScriptMessage(rawMessage)

  if (message.type === "unknown") {
    return false
  }

  handleMessage(message)
    .then(sendResponse)
    .catch((error: unknown) => {
      console.warn("Correct Page Language: message handling failed", error)
      sendResponse(createSnapshot())
    })

  return true
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") {
    return
  }

  const watchedKeys = Object.values(STORAGE_KEYS)
  const hasRelevantChange = watchedKeys.some((key) => key in changes)

  if (!hasRelevantChange) {
    return
  }

  void refreshStorageAndApplyStoredCorrection().then(() => {
    if (
      correction.action !== "apply" ||
      correction.reason !== "manual-override"
    ) {
      scheduleDetection()
    }
  })
})

async function start(): Promise<void> {
  if (!supportedPage) {
    return
  }

  await waitForDocumentElement()
  captureOriginalLanguage()
  await refreshStorageAndApplyStoredCorrection()
  startDetectionObserver()

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleDetection, {
      once: true,
    })
  } else {
    scheduleDetection()
  }
}

void start()
