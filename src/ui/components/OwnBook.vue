<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from "vue";
import {
  editions,
  missingRoles,
  type DocumentRole,
  type Documents,
  type EditionId,
} from "../../domain/books/own";
import { verifyOwn } from "../../storage/pdf/verify-own";
import { canPickPdf, pickPdf } from "../../storage/pdf/picker";
import { getStore, noteStorageFailure } from "../storage";
import { useLibrary } from "../library/library";
import BookLevel from "./BookLevel.vue";

const props = defineProps<{ openOnReady?: boolean; catalogue?: boolean }>();
let active = true;
let revision = 0;
onBeforeUnmount(() => {
  active = false;
  revision++;
});
const library = useLibrary();
const supported = canPickPdf();
const opened = ref(false);
const busy = ref(false);
const edition = ref<EditionId>("essential-4");
const documents = shallowRef<Documents<FileSystemFileHandle>>({});
const saved = ref(false);
const savedEdition = ref<EditionId>();
const attempted = ref(false);
const error = ref("");
const message = ref("");
const action = useTemplateRef<HTMLButtonElement>("action");
const editionInput = useTemplateRef<HTMLSelectElement>("editionInput");
const saveButton = useTemplateRef<HTMLButtonElement>("saveButton");
const clearButton = useTemplateRef<HTMLButtonElement>("clearButton");
const importButton = useTemplateRef<HTMLButtonElement>("importButton");
const form = useTemplateRef<HTMLFormElement>("form");
const heading = useTemplateRef<HTMLElement>("heading");
const current = computed(() => editions.find((item) => item.id === edition.value)!);
const available = computed(() =>
  editions.filter(
    (item) =>
      !library.books.some((book) => book.id === item.id) &&
      !library.unreadable.some((book) => book.id === item.id),
  ),
);
const missing = computed(() => missingRoles(edition.value, documents.value));
const labels: Record<DocumentRole, string> = {
  book: "PDF книги",
  exercises: "PDF упражнений",
  keys: "PDF ключей",
};

let trigger: HTMLButtonElement | undefined;
async function open(target?: EditionId, source?: HTMLButtonElement) {
  if (
    !supported ||
    busy.value ||
    library.status !== "ready" ||
    !available.value.length ||
    (target && !available.value.some((item) => item.id === target))
  )
    return;
  const focused = document.activeElement === (source ?? action.value);
  const currentRevision = ++revision;
  busy.value = true;
  error.value = "";
  try {
    const selection = await (await getStore()).getOwnBook();
    if (!active || revision !== currentRevision || library.status !== "ready") return;
    if (target && !available.value.some((item) => item.id === target)) return;
    if (!available.value.length) return;
    const restored = available.value.some((item) => item.id === selection?.edition);
    edition.value = target ?? (restored ? selection!.edition : available.value[0]!.id);
    documents.value = selection?.edition === edition.value ? selection.documents : {};
    saved.value = selection !== undefined;
    savedEdition.value = selection?.edition;
    attempted.value = false;
    message.value = "";
    trigger = source;
    opened.value = true;
    busy.value = false;
    await nextTick();
    if (
      (focused || props.openOnReady) &&
      (document.activeElement === document.body || document.activeElement === source)
    )
      editionInput.value?.focus();
  } catch (caught) {
    noteStorageFailure(caught);
    error.value = "Не удалось прочитать выбор. Попробуйте ещё раз.";
    await nextTick();
    if (props.openOnReady && document.activeElement === document.body) action.value?.focus();
  } finally {
    busy.value = false;
  }
}
function openEdition(id: EditionId, source: HTMLButtonElement) {
  if (opened.value && edition.value === id && !busy.value && library.status === "ready") {
    trigger = source;
    editionInput.value?.focus();
    return;
  }
  void open(id, source);
}
defineExpose({ openEdition });
let autoOpened = false;
watch(
  () => library.status,
  (status) => {
    if (status === "ready" && props.openOnReady && supported && !autoOpened) {
      autoOpened = true;
      void open();
    }
  },
  { immediate: true },
);
watch(available, async (items) => {
  if (!opened.value || items.some((item) => item.id === edition.value)) return;
  const focused = form.value?.contains(document.activeElement) ?? false;
  const importing = busy.value && document.activeElement === importButton.value;
  revision++;
  documents.value = {};
  attempted.value = false;
  if (items.length) edition.value = items[0]!.id;
  else opened.value = false;
  await nextTick();
  if (focused && !(importing && items.length) && document.activeElement === document.body) {
    if (items.length && !busy.value) editionInput.value?.focus();
    else heading.value?.focus();
  }
});
async function close() {
  revision++;
  opened.value = false;
  error.value = "";
  await nextTick();
  if (trigger) {
    if (trigger.isConnected) trigger.focus();
    else heading.value?.focus();
  } else if (action.value) action.value.focus();
  else heading.value?.focus();
}
function changeEdition(event: Event) {
  const input = event.target as HTMLSelectElement;
  if (library.status !== "ready") {
    input.value = edition.value;
    return;
  }
  edition.value = input.value as EditionId;
  revision++;
  documents.value = {};
  attempted.value = false;
  error.value = "";
  message.value = "";
}
async function choose(role: DocumentRole) {
  if (library.status !== "ready") return;
  error.value = "";
  const currentRevision = ++revision;
  try {
    const handle = await pickPdf();
    if (!active || !opened.value || busy.value || revision !== currentRevision) return;
    if (handle === "not-pdf") error.value = "Выберите файл PDF. Попробуйте ещё раз.";
    else if (handle) {
      documents.value = { ...documents.value, [role]: handle };
      message.value = "";
    }
  } catch {
    if (!active || !opened.value || busy.value || revision !== currentRevision) return;
    error.value = "Не удалось выбрать файл. Попробуйте ещё раз.";
  }
}
async function save() {
  if (busy.value || library.status !== "ready") return;
  attempted.value = true;
  error.value = "";
  message.value = "";
  if (missing.value.length) return;
  busy.value = true;
  const currentRevision = ++revision;
  const selection = { edition: edition.value, documents: documents.value };
  try {
    const failure = await verifyOwn(
      selection.edition,
      selection.documents,
      undefined,
      async (bytes, sha256) => {
        if (selection.edition === "golitsynsky-9") return;
        const { recogniseOwnBytes } = await import("../own/add-own");
        await recogniseOwnBytes(selection.edition, bytes, sha256);
      },
    );
    if (!active || revision !== currentRevision) return;
    if (failure) {
      const detail = {
        unavailable: "Проверка этого издания пока недоступна.",
        read: "Не удалось прочитать файл. Выберите его ещё раз.",
        mismatch: "Файл не соответствует выбранному изданию. Выберите другой файл.",
      }[failure.reason];
      error.value = `${labels[failure.role]}: ${detail}`;
      return;
    }
    const store = await getStore();
    if (!active || revision !== currentRevision) return;
    await store.putOwnBook(selection);
    saved.value = true;
    savedEdition.value = selection.edition;
    message.value = "Выбор сохранён.";
  } catch (caught) {
    if (!active || revision !== currentRevision) return;
    if (caught && typeof caught === "object" && "details" in caught)
      error.value = `Файл не соответствует выбранному изданию: ${caught.details}. Выберите другой файл.`;
    else if (caught && typeof caught === "object" && "reason" in caught)
      error.value = "PDF книги: не удалось прочитать текст. Выберите PDF с текстовым слоем.";
    else {
      noteStorageFailure(caught);
      error.value = "Не удалось сохранить выбор. Попробуйте ещё раз.";
    }
  } finally {
    busy.value = false;
  }
}
async function importBook() {
  if (busy.value || library.status !== "ready") return;
  const focused = document.activeElement === importButton.value;
  const currentRevision = ++revision;
  busy.value = true;
  error.value = "";
  message.value = "Читаем файлы…";
  try {
    const selection = await (await getStore()).getOwnBook();
    if (
      !selection ||
      selection.edition !== savedEdition.value ||
      missingRoles(selection.edition, selection.documents).length
    ) {
      error.value = "Сохранённый выбор изменился. Откройте форму заново.";
      return;
    }
    const { readOwnPack, OwnPackError } = await import("../own/add-own");
    try {
      const pack = await readOwnPack(selection);
      if (!active || revision !== currentRevision) return;
      const installed = await library.addOwn(pack, selection);
      if (active) {
        if (installed) message.value = "Книга добавлена в библиотеку.";
        else error.value = "Сохранённый выбор изменился. Откройте форму заново.";
      }
    } catch (caught) {
      if (!active || revision !== currentRevision) return;
      if (caught instanceof OwnPackError)
        error.value = `Не удалось прочитать книгу: ${caught.details}. Проверьте издание и выберите другой файл.`;
      else if (caught && typeof caught === "object" && "role" in caught && "reason" in caught) {
        const role = caught.role as DocumentRole;
        const detail =
          caught.reason === "mismatch"
            ? "Файл не соответствует выбранному изданию. Выберите другой файл."
            : caught.reason === "text"
              ? "Не удалось прочитать текст. Выберите PDF с текстовым слоем."
              : "Не удалось прочитать файл. Выберите его ещё раз.";
        error.value = `${labels[role]}: ${detail}`;
      } else {
        noteStorageFailure(caught);
        error.value = "Не удалось добавить книгу. Попробуйте ещё раз.";
      }
    }
  } catch (caught) {
    noteStorageFailure(caught);
    if (active) error.value = "Не удалось прочитать сохранённый выбор. Попробуйте ещё раз.";
  } finally {
    if (active && error.value) message.value = "";
    busy.value = false;
    if (active && focused) {
      await nextTick();
      if (document.activeElement === document.body) {
        if (available.value.length) editionInput.value?.focus();
        else heading.value?.focus();
      }
    }
  }
}
async function clear() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await (await getStore()).clearOwnBook();
    const focused = document.activeElement === clearButton.value;
    saved.value = false;
    savedEdition.value = undefined;
    documents.value = {};
    attempted.value = false;
    message.value = "Выбор удалён.";
    busy.value = false;
    await nextTick();
    if (focused && document.activeElement === document.body) saveButton.value?.focus();
  } catch (caught) {
    noteStorageFailure(caught);
    error.value = "Не удалось удалить выбор. Попробуйте ещё раз.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="own-books card" aria-labelledby="own-books-heading">
    <h2 id="own-books-heading" ref="heading" tabindex="-1">Свои книги</h2>
    <p v-if="!supported && !catalogue">Выбор файлов доступен в Chrome и Edge на компьютере.</p>
    <template v-else-if="supported && (library.status === 'ready' || opened)">
      <p v-if="!available.length">Все поддерживаемые книги добавлены.</p>
      <button
        v-else-if="!opened"
        ref="action"
        class="action"
        type="button"
        :aria-disabled="busy"
        @click="open()"
      >
        Добавить свою книгу
      </button>
      <form v-else ref="form" @submit.prevent="save">
        <p>Сохраните выбор, чтобы прочитать поддерживаемое издание.</p>
        <label for="own-edition">Издание</label>
        <select
          id="own-edition"
          ref="editionInput"
          :value="edition"
          :disabled="busy"
          :aria-disabled="library.status !== 'ready' || undefined"
          @change="changeEdition"
        >
          <option v-for="item in available" :key="item.id" :value="item.id">
            {{ item.title }}{{ item.level ? ` — ${item.level}` : "" }}
          </option>
        </select>
        <BookLevel :id="edition" />
        <div v-for="role in current.roles" :key="role" class="document">
          <button
            type="button"
            class="secondary"
            :disabled="busy"
            :aria-disabled="library.status !== 'ready' || undefined"
            :aria-describedby="`own-file-${role}`"
            @click="choose(role)"
          >
            Выбрать {{ labels[role] }}
          </button>
          <span :id="`own-file-${role}`">{{ documents[role]?.name ?? "Файл не выбран" }}</span>
          <p v-if="attempted && missing.includes(role)" class="failure" role="alert">
            Выберите {{ labels[role] }}.
          </p>
        </div>
        <div class="actions">
          <button
            ref="saveButton"
            :class="savedEdition === edition ? 'secondary' : 'action'"
            type="submit"
            :aria-disabled="busy || library.status !== 'ready'"
          >
            Сохранить выбор
          </button>
          <button
            v-if="savedEdition && edition === savedEdition"
            ref="importButton"
            class="action"
            type="button"
            :aria-disabled="busy || library.status !== 'ready'"
            aria-describedby="own-import-description"
            @click="importBook"
          >
            Прочитать и добавить
          </button>
          <button
            v-if="saved"
            ref="clearButton"
            class="secondary"
            type="button"
            :aria-disabled="busy"
            @click="clear"
          >
            Удалить выбор
          </button>
          <button class="secondary" type="button" :disabled="busy" @click="close">Закрыть</button>
        </div>
        <p v-if="savedEdition && edition === savedEdition" id="own-import-description">
          Будут прочитаны файлы из сохранённого выбора.
        </p>
      </form>
      <p v-if="error" class="failure" role="alert">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
    </template>
  </section>
</template>

<style scoped>
.own-books {
  padding: 1rem;
  margin: 1.5rem 0;
}
h2 {
  font-size: 1.25rem;
  margin: 0 0 0.75rem;
}
p {
  margin: 0 0 0.75rem;
}
label,
select {
  display: block;
}
select {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  color: var(--color-text);
  font: inherit;
  margin: 0.25rem 0 0.5rem;
  max-width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem;
}
.document {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.document span {
  overflow-wrap: anywhere;
}
.secondary {
  min-height: 2.75rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}
.failure {
  color: var(--color-error);
}
</style>
