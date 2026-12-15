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
import { t } from "@/shared/i18n"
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
      ? t("detectionReliable")
      : t("detectionLowConfidence")
    return t("detectionSummary", [
      languageLabel(state.value.detection.language),
      state.value.detection.percentage,
      reliability,
    ])
  }

  if (state.value.detection.status === "empty-input") {
    return t("detectionNoVisibleText")
  }

  if (state.value.detection.status === "undetermined") {
    return t("detectionUndetermined")
  }

  if (state.value.detection.status === "not-run") {
    return t("detectionNotRun")
  }

  return t("detectionUnavailable")
})

const correctionText = computed(() => {
  if (state.value.correction.action === "apply") {
    if (state.value.correction.reason === "manual-override") {
      return t("correctionManualOverride", [
        languageLabel(state.value.correction.language),
      ])
    }

    if (state.value.correction.reason === "remembered-language") {
      return t("correctionRemembered", [
        languageLabel(state.value.correction.language),
      ])
    }

    return t("correctionDetected", [
      languageLabel(state.value.correction.language),
    ])
  }

  if (state.value.correction.reason === "already-correct") {
    return t("correctionAlreadyCorrect")
  }

  if (state.value.correction.reason === "extension-disabled") {
    return t("correctionExtensionDisabled")
  }

  if (state.value.correction.reason === "automatic-detection-disabled") {
    return t("correctionAutomaticDisabled")
  }

  if (state.value.correction.reason === "detection-not-reliable") {
    return t("correctionLowConfidence")
  }

  return t("correctionNone")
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
    errorMessage.value = t("errorUnsupportedPage")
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
      errorMessage.value = t("errorContentScriptUnavailable")
      return
    }

    state.value = result.snapshot
    synchronizeManualInputs()
    statusMessage.value = t("statusReloadPrompt")
  } finally {
    isBusy.value = false
  }
}

async function persistSettings(): Promise<void> {
  errorMessage.value = ""

  try {
    await saveSettings(state.value.settings)
    statusMessage.value = t("statusSettingsSaved")
  } catch {
    errorMessage.value = t("errorSettingsSave")
  }
}

async function applyManualLanguage(): Promise<void> {
  if (!canApplyManual.value) {
    errorMessage.value = t("errorInvalidLanguageTag")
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
        <h1>{{ t("extensionName") }}</h1>
        <p class="muted">{{ t("popupTagline") }}</p>
      </div>
      <span
        v-if="state.correction.action === 'apply'"
        class="badge success"
      >
        {{ t("statusActive") }}
      </span>
      <span
        v-else
        class="badge warning"
      >
        {{ t("statusWatching") }}
      </span>
    </header>

    <p
      v-if="isLoading"
      class="card"
    >
      {{ t("statusLoading") }}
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
        :aria-label="t('ariaCurrentPageStatus')"
      >
        <div class="row space-between">
          <strong>{{ state.hostname }}</strong>
          <button
            class="link-button"
            type="button"
            @click="detectNow"
          >
            {{ t("buttonDetectAgain") }}
          </button>
        </div>

        <dl class="status-grid">
          <dt>{{ t("labelDeclared") }}</dt>
          <dd>{{ languageLabel(state.originalDeclaredLanguage) }}</dd>
          <dt>{{ t("labelCurrentLanguage") }}</dt>
          <dd>{{ languageLabel(state.currentHtmlLanguage) }}</dd>
          <dt>{{ t("labelDetected") }}</dt>
          <dd>{{ detectionText }}</dd>
          <dt>{{ t("labelCorrection") }}</dt>
          <dd>{{ correctionText }}</dd>
        </dl>
      </section>

      <section
        class="card stack"
        :aria-label="t('ariaAutomaticSettings')"
      >
        <label class="row">
          <input
            v-model="state.settings.enabled"
            type="checkbox"
            @change="persistSettings"
          />
          {{ t("labelEnableCorrection") }}
        </label>

        <label class="row">
          <input
            v-model="state.settings.automaticDetection"
            type="checkbox"
            :disabled="!state.settings.enabled"
            @change="persistSettings"
          />
          {{ t("labelAutomaticDetection") }}
        </label>
      </section>

      <section
        class="card stack"
        :aria-label="t('ariaManualOverride')"
      >
        <div>
          <label for="language-select">{{ t("labelManualOverrideSite") }}</label>
          <select
            id="language-select"
            v-model="selectedLanguage"
          >
            <option value="">{{ t("optionChooseLanguage") }}</option>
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
          <label for="custom-language">{{ t("labelCustomLanguageTag") }}</label>
          <input
            id="custom-language"
            v-model="customLanguage"
            :placeholder="t('placeholderCustomLanguageTag')"
            autocapitalize="off"
            spellcheck="false"
          />
          <p class="help-text">
            {{ t("helpCustomLanguageTag") }}
          </p>
        </div>

        <div class="row">
          <button
            class="primary"
            type="button"
            :disabled="!canApplyManual"
            @click="applyManualLanguage"
          >
            {{ t("buttonSaveOverride") }}
          </button>
          <button
            v-if="detectedLanguage.length > 0"
            type="button"
            :disabled="isBusy"
            @click="useDetectedLanguage"
          >
            {{ t("buttonUseDetected") }}
          </button>
          <button
            v-if="state.manualOverrideLanguage.length > 0"
            type="button"
            :disabled="isBusy"
            @click="clearManualLanguage"
          >
            {{ t("buttonClear") }}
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
      <span class="help-text">{{ t("footerLocalDetection") }}</span>
      <button
        class="link-button"
        type="button"
        @click="openOptions"
      >
        {{ t("buttonOptions") }}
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
