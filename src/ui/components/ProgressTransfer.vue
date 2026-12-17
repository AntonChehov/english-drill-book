<script lang="ts">
import { ref } from "vue";

const importFailure = ref("");
const importing = ref(false);
</script>

<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { decodeProgressExport, ProgressImportError } from "../../storage/db";
import { isStorageProtected } from "../persistence";
import { getStore, noteStorageFailure } from "../storage";
import { applyTheme, importingSettings } from "../theme";

const protectedStorage = ref(false);
const file = ref<File>();
const url = ref<string>();
const canShare = ref(false);
const useSettings = ref(false);
const status = ref("");
const busy = ref(false);
const fileInput = ref<HTMLInputElement>();
let mounted = true;

onMounted(async () => {
  protectedStorage.value = await isStorageProtected();
});
onUnmounted(() => {
  mounted = false;
  if (url.value) URL.revokeObjectURL(url.value);
});

async function prepare() {
  busy.value = true;
  status.value = "";
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = undefined;
  file.value = undefined;
  canShare.value = false;
  try {
    const data = await (await getStore()).exportProgress();
    if (!mounted) return;
    const next = new File([JSON.stringify(data)], "english-drill-book-progress.json", {
      type: "application/json",
    });
    file.value = next;
    url.value = URL.createObjectURL(next);
    try {
      canShare.value =
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [next] });
    } catch {
      canShare.value = false;
    }
  } catch (error) {
    noteStorageFailure(error);
    status.value = "Не удалось подготовить данные. Попробуйте ещё раз.";
  } finally {
    busy.value = false;
  }
}

async function share() {
  if (!file.value) return;
  status.value = "";
  try {
    await navigator.share({ files: [file.value] });
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError"))
      status.value = "Не удалось отправить файл. Попробуйте ещё раз или скачайте его.";
  }
}

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const selected = input.files?.[0];
  if (!selected || importing.value) return;
  const importSettings = useSettings.value;
  if (importSettings) importingSettings.value = true;
  importing.value = true;
  importFailure.value = "";
  status.value = "";
  try {
    const data = await decodeProgressExport(await selected.text());
    const changed = await (await getStore()).importProgress(data, importSettings);
    if (importSettings && data.settings?.theme) applyTheme(data.settings.theme);
    if (changed) window.dispatchEvent(new Event("focus"));
    status.value = changed ? "Данные импортированы." : "Новых данных нет.";
  } catch (error) {
    noteStorageFailure(error);
    const reason = error instanceof ProgressImportError ? error.reason : undefined;
    const detail =
      reason === undefined
        ? "Попробуйте ещё раз."
        : {
            json: "Файл повреждён или не в формате JSON.",
            kind: "Это не файл экспорта прогресса.",
            version: "Эта версия файла не поддерживается.",
            records: "В файле отсутствуют или повреждены данные.",
            date: "В файле есть недопустимая дата.",
          }[reason];
    importFailure.value = `Не удалось импортировать данные. ${detail}`;
  } finally {
    input.value = "";
    if (importSettings) importingSettings.value = false;
    importing.value = false;
  }
}
</script>

<template>
  <section id="data" class="card data" aria-labelledby="data-heading">
    <h2 id="data-heading">Данные</h2>
    <p v-if="!protectedStorage">
      Браузер может удалить прогресс, если на устройстве почти не осталось места. Регулярно
      экспортируйте данные.
    </p>
    <button class="action" type="button" :disabled="busy" @click="prepare">Экспорт данных</button>
    <div v-if="url">
      <a class="secondary" :href="url" :download="file?.name">Скачать файл</a>
      <button v-if="canShare" class="secondary" type="button" @click="share">
        Поделиться файлом
      </button>
      <p v-else>Файл можно отправить любым удобным способом.</p>
    </div>
    <h3>Импорт данных</h3>
    <label
      ><input v-model="useSettings" type="checkbox" :disabled="busy || importing" /> Импортировать
      настройки</label
    >
    <button
      class="secondary"
      type="button"
      :disabled="busy || importing"
      @click="fileInput?.click()"
    >
      Выбрать файл
    </button>
    <input
      ref="fileInput"
      hidden
      type="file"
      accept=".json,application/json"
      @change="importFile"
    />
    <p role="status" aria-live="polite">{{ importFailure }}</p>
    <p role="status" aria-live="polite">{{ status }}</p>
  </section>
</template>

<style scoped>
.data {
  margin: 1.5rem 0;
  padding: 1rem;
}
label {
  display: block;
  margin: 0.75rem 0;
}
</style>
