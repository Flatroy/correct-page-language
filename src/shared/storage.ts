import { MAX_REMEMBERED_SITES, STORAGE_KEYS } from "./constants"
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  type ExtensionSettings,
} from "./settings"
import {
  languageForHost,
  normalizeRememberedLanguageMap,
  normalizeSiteLanguageMap,
  pruneSiteLanguageMap,
  rememberedLanguageForDeclaration,
  removeLanguageForHost,
  upsertLanguageForHost,
  upsertRememberedLanguageForHost,
  type RememberedLanguageEntry,
  type SiteLanguageMap,
} from "./site-rules"

export interface ExtensionStorageData {
  settings: ExtensionSettings
  manualOverrides: SiteLanguageMap
  detectedMemory: SiteLanguageMap<RememberedLanguageEntry>
}

export async function loadExtensionStorage(): Promise<ExtensionStorageData> {
  const storedValues = await chrome.storage.local.get([
    STORAGE_KEYS.settings,
    STORAGE_KEYS.manualOverrides,
    STORAGE_KEYS.detectedMemory,
  ])

  return {
    settings: normalizeSettings(storedValues[STORAGE_KEYS.settings]),
    manualOverrides: normalizeSiteLanguageMap(
      storedValues[STORAGE_KEYS.manualOverrides],
    ),
    detectedMemory: normalizeRememberedLanguageMap(
      storedValues[STORAGE_KEYS.detectedMemory],
    ),
  }
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.settings]: normalizeSettings(settings),
  })
}

export async function saveManualOverride(
  hostname: string,
  language: string,
): Promise<void> {
  const storageData = await loadExtensionStorage()
  const manualOverrides = upsertLanguageForHost(
    storageData.manualOverrides,
    hostname,
    language,
    Date.now(),
  )

  await chrome.storage.local.set({
    [STORAGE_KEYS.manualOverrides]: manualOverrides,
  })
}

export async function clearManualOverride(hostname: string): Promise<void> {
  const storageData = await loadExtensionStorage()
  const manualOverrides = removeLanguageForHost(
    storageData.manualOverrides,
    hostname,
  )

  await chrome.storage.local.set({
    [STORAGE_KEYS.manualOverrides]: manualOverrides,
  })
}

export async function rememberDetectedLanguage(
  hostname: string,
  language: string,
  declaredLanguage: string,
): Promise<void> {
  const storageData = await loadExtensionStorage()
  const updatedMemory = upsertRememberedLanguageForHost(
    storageData.detectedMemory,
    hostname,
    language,
    declaredLanguage,
    Date.now(),
  )
  const prunedMemory = pruneSiteLanguageMap(updatedMemory, MAX_REMEMBERED_SITES)

  await chrome.storage.local.set({
    [STORAGE_KEYS.detectedMemory]: prunedMemory,
  })
}

export async function removeRememberedLanguage(
  hostname: string,
): Promise<void> {
  const storageData = await loadExtensionStorage()
  const detectedMemory = removeLanguageForHost(
    storageData.detectedMemory,
    hostname,
  )

  await chrome.storage.local.set({
    [STORAGE_KEYS.detectedMemory]: detectedMemory,
  })
}

export async function clearRememberedLanguages(): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.detectedMemory]: {},
  })
}

export function defaultExtensionStorage(): ExtensionStorageData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    manualOverrides: {},
    detectedMemory: {},
  }
}

export function manualLanguageForHost(
  storageData: ExtensionStorageData,
  hostname: string,
): string {
  return languageForHost(storageData.manualOverrides, hostname)
}

export function rememberedLanguageForHost(
  storageData: ExtensionStorageData,
  hostname: string,
  declaredLanguage: string,
): string {
  return rememberedLanguageForDeclaration(
    storageData.detectedMemory,
    hostname,
    declaredLanguage,
  )
}
