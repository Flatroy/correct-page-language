<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import {
  MINIMUM_PERCENTAGE_CEILING,
  MINIMUM_PERCENTAGE_FLOOR,
} from "@/shared/constants"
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
    statusMessage.value = "Settings saved."
  } catch {
    errorMessage.value = "Could not save settings."
  } finally {
    isSaving.value = false
  }
}

async function removeManualOverride(hostname: string): Promise<void> {
  await clearManualOverride(hostname)
  await reloadStorage()
  statusMessage.value = `Removed the override for ${hostname}.`
}

async function removeMemory(hostname: string): Promise<void> {
  await removeRememberedLanguage(hostname)
  await reloadStorage()
  statusMessage.value = `Removed the remembered language for ${hostname}.`
}

async function clearMemory(): Promise<void> {
  const confirmed = window.confirm(
    "Remove all remembered automatic language corrections?",
  )

  if (!confirmed) {
    return
  }

  await clearRememberedLanguages()
  await reloadStorage()
  statusMessage.value = "Remembered language corrections removed."
}

onMounted(async () => {
  await reloadStorage()
  isLoading.value = false
})
</script>

<template>
  <main class="options-shell stack">
    <header>
      <h1>Correct Page Language Options</h1>
      <p class="muted">
        Control automatic detection and the language corrections stored for each
        site.
      </p>
    </header>

    <p
      v-if="isLoading"
      class="card"
    >
      Loading settings…
    </p>

    <template v-else>
      <section
        class="card stack"
        aria-label="General settings"
      >
        <h2>General</h2>

        <label class="row">
          <input
            v-model="storageData.settings.enabled"
            type="checkbox"
            @change="persistSettings"
          />
          Enable language correction
        </label>

        <label class="row">
          <input
            v-model="storageData.settings.automaticDetection"
            type="checkbox"
            :disabled="!storageData.settings.enabled || isSaving"
            @change="persistSettings"
          />
          Detect page language automatically
        </label>

        <label class="row">
          <input
            v-model="storageData.settings.rememberDetected"
            type="checkbox"
            :disabled="!storageData.settings.enabled || isSaving"
            @change="persistSettings"
          />
          Remember confident automatic corrections per site
        </label>

        <div>
          <label for="minimum-percentage">
            Minimum detection confidence:
            {{ storageData.settings.minimumPercentage }}%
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
            Higher values reduce false corrections. The value is the percentage
            reported by Chrome's local detector.
          </p>
        </div>
      </section>

      <section
        class="card stack"
        aria-label="Manual site overrides"
      >
        <div class="row space-between">
          <h2>Manual overrides</h2>
          <span class="badge success">{{ manualOverrideEntries.length }}</span>
        </div>

        <p
          v-if="manualOverrideEntries.length === 0"
          class="muted"
        >
          No manual overrides. Use the extension popup on a site to add one.
        </p>

        <table v-else>
          <thead>
            <tr>
              <th>Site</th>
              <th>Language</th>
              <th>Updated</th>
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
                  Remove
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section
        class="card stack"
        aria-label="Remembered automatic corrections"
      >
        <div class="row space-between">
          <h2>Remembered automatic corrections</h2>
          <button
            v-if="rememberedEntries.length > 0"
            type="button"
            @click="clearMemory"
          >
            Clear all
          </button>
        </div>

        <p
          v-if="rememberedEntries.length === 0"
          class="muted"
        >
          No automatic corrections are remembered yet.
        </p>

        <table v-else>
          <thead>
            <tr>
              <th>Site</th>
              <th>Correction</th>
              <th>Declared</th>
              <th>Updated</th>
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
                  Remove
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
  text-align: left;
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
