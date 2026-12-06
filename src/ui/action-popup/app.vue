<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import { languageTagLabel as languageLabel } from "@/shared/display"
import { canonicalLanguageTag, isUsableLanguageTag } from "@/shared/language"
import {
  createEmptyPageLanguageSnapshot,
  MESSAGE_TYPES,
  type ContentScriptMessage,
  type PageLanguageSnapshot,
} from "@/shared/messages"
import { saveSettings } from "@/shared/storage"
import { sendToActiveTab } from "./tab-messaging"
import { COMMON_LANGUAGE_OPTIONS } from "@/shared/supported-languages"

const state = ref<PageLanguageSnapshot>(createEmptyPageLanguageSnapshot())
const isLoading = ref(true)
const isBusy = ref(false)
const errorMessage = ref("")
const statusMessage = ref("")
const selectedLanguage = ref("")
const customLanguage = ref("")
const languageOptions = COMMON_LANGUAGE_OPTIONS

const manualCandidate = computed(() =>
  canonicalLanguageTag(
    customLanguage.value.trim().length > 0
      ? customLanguage.value
      : selectedLanguage.value,
  ),
)

const canApplyManual = computed(
  () => isUsableLanguageTag(manualCandidate.value) && !isBusy.value,
)

const detectedLanguage = computed(() =>
  state.value.detection.status === "detected"
    ? state.value.detection.language
    : "",
)

const detectionText = computed(() => {
  if (state.value.detection.status === "detected") {
    const reliability = state.value.detection.reliable
      ? "reliable"
      : "low confidence"
    return `${languageLabel(state.value.detection.language)} · ${state.value.detection.percentage}% · ${reliability}`
  }

  if (state.value.detection.status === "empty-input") {
    return "No visible text found"
  }

  if (state.value.detection.status === "undetermined") {
    return "Chrome could not determine it"
  }

  if (state.value.detection.status === "not-run") {
    return "Detection has not run yet"
  }

  return "Detection unavailable"
})

const correctionText = computed(() => {
  if (state.value.correction.action === "apply") {
    if (state.value.correction.reason === "manual-override") {
      return `Manual override: ${languageLabel(state.value.correction.language)}`
    }

    if (state.value.correction.reason === "remembered-language") {
      return `Remembered correction: ${languageLabel(state.value.correction.language)}`
    }

    return `Detected correction: ${languageLabel(state.value.correction.language)}`
  }

  if (state.value.correction.reason === "already-correct") {
    return "The declared language already matches the page"
  }

  if (state.value.correction.reason === "extension-disabled") {
    return "The extension is disabled"
  }

  if (state.value.correction.reason === "automatic-detection-disabled") {
    return "Automatic detection is disabled"
  }

  if (state.value.correction.reason === "detection-not-reliable") {
    return "Detection confidence is below the threshold"
  }

  return "No correction is active"
})

function synchronizeManualInputs(): void {
  const manualLanguage = state.value.manualOverrideLanguage

  if (manualLanguage.length === 0) {
    selectedLanguage.value = ""
    customLanguage.value = ""
    return
  }

  if ((languageOptions as readonly string[]).includes(manualLanguage)) {
    selectedLanguage.value = manualLanguage
    customLanguage.value = ""
    return
  }

  selectedLanguage.value = ""
  customLanguage.value = manualLanguage
}

async function refreshState(): Promise<void> {
  const result = await sendToActiveTab({
    type: MESSAGE_TYPES.getPageLanguageState,
  })

  if (result.status === "unavailable") {
    errorMessage.value =
      "Correct Page Language can only inspect normal HTTP and HTTPS pages. Open a regular web page and try again."
    return
  }

  state.value = result.snapshot
  errorMessage.value = ""
  synchronizeManualInputs()
}

async function runMessage(message: ContentScriptMessage): Promise<void> {
  isBusy.value = true
  errorMessage.value = ""
  statusMessage.value = ""

  try {
    const result = await sendToActiveTab(message)

    if (result.status === "unavailable") {
      errorMessage.value =
        "The page content script is not available. Reload the page, then try again."
      return
    }

    state.value = result.snapshot
    synchronizeManualInputs()
    statusMessage.value =
      "Done. Reload the page if Chrome has already opened its translation prompt."
  } finally {
    isBusy.value = false
  }
}

async function persistSettings(): Promise<void> {
  errorMessage.value = ""

  try {
    await saveSettings(state.value.settings)
    statusMessage.value = "Settings saved."
  } catch {
    errorMessage.value = "Could not save settings."
  }
}

async function applyManualLanguage(): Promise<void> {
  if (!canApplyManual.value) {
    errorMessage.value =
      "Choose a language or enter a valid BCP 47 language tag."
    return
  }

  await runMessage({
    type: MESSAGE_TYPES.setManualLanguage,
    language: manualCandidate.value,
  })
}

async function useDetectedLanguage(): Promise<void> {
  if (detectedLanguage.value.length === 0) {
    return
  }

  await runMessage({
    type: MESSAGE_TYPES.setManualLanguage,
    language: detectedLanguage.value,
  })
}

async function clearManualLanguage(): Promise<void> {
  await runMessage({ type: MESSAGE_TYPES.clearManualLanguage })
}

async function detectNow(): Promise<void> {
  await runMessage({ type: MESSAGE_TYPES.detectNow })
}

function openOptions(): void {
  void chrome.runtime.openOptionsPage()
}

onMounted(async () => {
  await refreshState()
  isLoading.value = false
})
</script>

<template>
  <main class="popup-shell stack">
    <header class="row space-between">
      <div>
        <h1>Correct Page Language</h1>
        <p class="muted">Fix the page language for Chrome Translate.</p>
      </div>
      <span
        v-if="state.correction.action === 'apply'"
        class="badge success"
      >
        Active
      </span>
      <span
        v-else
        class="badge warning"
      >
        Watching
      </span>
    </header>

    <p
      v-if="isLoading"
      class="card"
    >
      Reading page language…
    </p>

    <div
      v-else-if="errorMessage.length > 0 && state.hostname.length === 0"
      class="card"
    >
      <p class="error-text">{{ errorMessage }}</p>
    </div>

    <template v-else>
      <section
        class="card stack"
        aria-label="Current page language status"
      >
        <div class="row space-between">
          <strong>{{ state.hostname }}</strong>
          <button
            class="link-button"
            type="button"
            @click="detectNow"
          >
            Detect again
          </button>
        </div>

        <dl class="status-grid">
          <dt>Declared</dt>
          <dd>{{ languageLabel(state.originalDeclaredLanguage) }}</dd>
          <dt>Current lang</dt>
          <dd>{{ languageLabel(state.currentHtmlLanguage) }}</dd>
          <dt>Detected</dt>
          <dd>{{ detectionText }}</dd>
          <dt>Correction</dt>
          <dd>{{ correctionText }}</dd>
        </dl>
      </section>

      <section
        class="card stack"
        aria-label="Automatic correction settings"
      >
        <label class="row">
          <input
            v-model="state.settings.enabled"
            type="checkbox"
            @change="persistSettings"
          />
          Enable language correction
        </label>

        <label class="row">
          <input
            v-model="state.settings.automaticDetection"
            type="checkbox"
            :disabled="!state.settings.enabled"
            @change="persistSettings"
          />
          Detect page language automatically
        </label>
      </section>

      <section
        class="card stack"
        aria-label="Manual language override"
      >
        <div>
          <label for="language-select">Manual override for this site</label>
          <select
            id="language-select"
            v-model="selectedLanguage"
          >
            <option value="">Choose a language</option>
            <option
              v-for="language in languageOptions"
              :key="language"
              :value="language"
            >
              {{ languageLabel(language) }}
            </option>
          </select>
        </div>

        <div>
          <label for="custom-language">Custom language tag</label>
          <input
            id="custom-language"
            v-model="customLanguage"
            placeholder="Example: fr, uk, zh-CN"
            autocapitalize="off"
            spellcheck="false"
          />
          <p class="help-text">
            A custom tag replaces the select value when filled in.
          </p>
        </div>

        <div class="row">
          <button
            class="primary"
            type="button"
            :disabled="!canApplyManual"
            @click="applyManualLanguage"
          >
            Save override
          </button>
          <button
            v-if="detectedLanguage.length > 0"
            type="button"
            :disabled="isBusy"
            @click="useDetectedLanguage"
          >
            Use detected
          </button>
          <button
            v-if="state.manualOverrideLanguage.length > 0"
            type="button"
            :disabled="isBusy"
            @click="clearManualLanguage"
          >
            Clear
          </button>
        </div>
      </section>
    </template>

    <p
      v-if="statusMessage.length > 0"
      class="help-text"
    >
      {{ statusMessage }}
    </p>
    <p
      v-if="errorMessage.length > 0 && state.hostname.length > 0"
      class="error-text"
    >
      {{ errorMessage }}
    </p>

    <footer class="row space-between">
      <span class="help-text">Detection runs locally in Chrome.</span>
      <button
        class="link-button"
        type="button"
        @click="openOptions"
      >
        Options
      </button>
    </footer>
  </main>
</template>

<style scoped>
.popup-shell {
  width: 380px;
  padding: 14px;
}

h1 {
  margin: 0;
  font-size: 18px;
}

header p {
  margin: 2px 0 0;
}
</style>
