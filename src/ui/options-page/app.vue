<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import {
  MINIMUM_PERCENTAGE_CEILING,
  MINIMUM_PERCENTAGE_FLOOR,
} from "@/shared/constants"
import { t } from "@/shared/i18n"
import {
  languageTagLabel as languageLabel,
  timestampLabel as formatTimestamp,
} from "@/shared/display"
import {
  clearManualOverride,
  clearRememberedLanguages,
  defaultExtensionStorage,
  loadExtensionStorage,
  removeRememberedLanguage,
  saveSettings,
  type ExtensionStorageData,
} from "@/shared/storage"

const storageData = ref<ExtensionStorageData>(defaultExtensionStorage())
const isLoading = ref(true)
const isSaving = ref(false)
const statusMessage = ref("")
const errorMessage = ref("")

const manualOverrideEntries = computed(() =>
  Object.entries(storageData.value.manualOverrides).sort((first, second) =>
    first[0].localeCompare(second[0]),
  ),
)

const rememberedEntries = computed(() =>
  Object.entries(storageData.value.detectedMemory).sort(
    (first, second) => second[1].updatedAt - first[1].updatedAt,
  ),
)

async function reloadStorage(): Promise<void> {
  storageData.value = await loadExtensionStorage()
}

async function persistSettings(): Promise<void> {
  isSaving.value = true
  statusMessage.value = ""
  errorMessage.value = ""

  try {
    await saveSettings(storageData.value.settings)
    statusMessage.value = t("statusSettingsSaved")
  } catch {
    errorMessage.value = t("errorSettingsSave")
  } finally {
    isSaving.value = false
  }
}

async function removeManualOverride(hostname: string): Promise<void> {
  await clearManualOverride(hostname)
  await reloadStorage()
  statusMessage.value = t("statusRemovedOverride", [hostname])
}

async function removeMemory(hostname: string): Promise<void> {
  await removeRememberedLanguage(hostname)
  await reloadStorage()
  statusMessage.value = t("statusRemovedRemembered", [hostname])
}

async function clearMemory(): Promise<void> {
  const confirmed = window.confirm(t("confirmClearRemembered"))

  if (!confirmed) {
    return
  }

  await clearRememberedLanguages()
  await reloadStorage()
  statusMessage.value = t("statusClearedRemembered")
}

onMounted(async () => {
  await reloadStorage()
  isLoading.value = false
})
</script>

<template>
  <main class="options-shell stack">
    <header>
      <h1>{{ t("optionsTitle") }}</h1>
      <p class="muted">
        {{ t("optionsIntro") }}
      </p>
    </header>

    <p
      v-if="isLoading"
      class="card"
    >
      {{ t("optionsLoading") }}
    </p>

    <template v-else>
      <section
        class="card stack"
        :aria-label="t('headingGeneral')"
      >
        <h2>{{ t("headingGeneral") }}</h2>

        <label class="row">
          <input
            v-model="storageData.settings.enabled"
            type="checkbox"
            @change="persistSettings"
          />
          {{ t("labelEnableCorrection") }}
        </label>

        <label class="row">
          <input
            v-model="storageData.settings.automaticDetection"
            type="checkbox"
            :disabled="!storageData.settings.enabled || isSaving"
            @change="persistSettings"
          />
          {{ t("labelAutomaticDetection") }}
        </label>

        <label class="row">
          <input
            v-model="storageData.settings.rememberDetected"
            type="checkbox"
            :disabled="!storageData.settings.enabled || isSaving"
            @change="persistSettings"
          />
          {{ t("labelRememberDetected") }}
        </label>

        <div>
          <label for="minimum-percentage">
            {{ t("labelMinimumConfidence", [storageData.settings.minimumPercentage]) }}
          </label>
          <input
            id="minimum-percentage"
            v-model.number="storageData.settings.minimumPercentage"
            type="range"
            :min="MINIMUM_PERCENTAGE_FLOOR"
            :max="MINIMUM_PERCENTAGE_CEILING"
            step="5"
            :disabled="!storageData.settings.enabled || isSaving"
            @change="persistSettings"
          />
          <p class="help-text">
            {{ t("helpMinimumConfidence") }}
          </p>
        </div>
      </section>

      <section
        class="card stack"
        :aria-label="t('headingManualOverrides')"
      >
        <div class="row space-between">
          <h2>{{ t("headingManualOverrides") }}</h2>
          <span class="badge success">{{ manualOverrideEntries.length }}</span>
        </div>

        <p
          v-if="manualOverrideEntries.length === 0"
          class="muted"
        >
          {{ t("emptyManualOverrides") }}
        </p>

        <table v-else>
          <thead>
            <tr>
              <th>{{ t("tableSite") }}</th>
              <th>{{ t("tableLanguage") }}</th>
              <th>{{ t("tableUpdated") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="[hostname, entry] in manualOverrideEntries"
              :key="hostname"
            >
              <td>{{ hostname }}</td>
              <td>{{ languageLabel(entry.language) }}</td>
              <td>{{ formatTimestamp(entry.updatedAt) }}</td>
              <td>
                <button
                  type="button"
                  @click="removeManualOverride(hostname)"
                >
                  {{ t("buttonRemove") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section
        class="card stack"
        :aria-label="t('headingRememberedCorrections')"
      >
        <div class="row space-between">
          <h2>{{ t("headingRememberedCorrections") }}</h2>
          <button
            v-if="rememberedEntries.length > 0"
            type="button"
            @click="clearMemory"
          >
            {{ t("buttonClearAll") }}
          </button>
        </div>

        <p
          v-if="rememberedEntries.length === 0"
          class="muted"
        >
          {{ t("emptyRememberedCorrections") }}
        </p>

        <table v-else>
          <thead>
            <tr>
              <th>{{ t("tableSite") }}</th>
              <th>{{ t("tableCorrection") }}</th>
              <th>{{ t("tableDeclared") }}</th>
              <th>{{ t("tableUpdated") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="[hostname, entry] in rememberedEntries"
              :key="hostname"
            >
              <td>{{ hostname }}</td>
              <td>{{ languageLabel(entry.language) }}</td>
              <td>{{ languageLabel(entry.declaredLanguage) }}</td>
              <td>{{ formatTimestamp(entry.updatedAt) }}</td>
              <td>
                <button
                  type="button"
                  @click="removeMemory(hostname)"
                >
                  {{ t("buttonRemove") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>

    <p
      v-if="statusMessage.length > 0"
      class="help-text"
    >
      {{ statusMessage }}
    </p>
    <p
      v-if="errorMessage.length > 0"
      class="error-text"
    >
      {{ errorMessage }}
    </p>
  </main>
</template>

<style scoped>
.options-shell {
  width: min(860px, calc(100vw - 32px));
  margin: 24px auto;
}

h1,
h2 {
  margin: 0;
}

h1 {
  font-size: 24px;
}

h2 {
  font-size: 16px;
}

header p {
  margin-bottom: 0;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  border-bottom: 1px solid var(--border);
  padding: 8px 6px;
  text-align: start;
  vertical-align: top;
}

th {
  color: var(--muted);
  font-size: 12px;
}

td:first-child {
  overflow-wrap: anywhere;
}
</style>
