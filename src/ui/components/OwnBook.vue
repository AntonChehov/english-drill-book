<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef } from "vue";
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
const current = computed(() => editions.find((item) => item.id === edition.value)!);
const missing = computed(() => missingRoles(edition.value, documents.value));
const labels: Record<DocumentRole, string> = {
  book: "PDF книги",
  exercises: "PDF упражнений",
  keys: "PDF ключей",
};

async function open() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const selection = await (await getStore()).getOwnBook();
    edition.value = selection?.edition ?? "essential-4";
    documents.value = selection?.documents ?? {};
    saved.value = selection !== undefined;
    savedEdition.value = selection?.edition;
    attempted.value = false;
    message.value = "";
    const focused = document.activeElement === action.value;
    opened.value = true;
    busy.value = false;
    await nextTick();
    if (focused && document.activeElement === document.body) editionInput.value?.focus();
  } catch (caught) {
    noteStorageFailure(caught);
    error.value = "Не удалось прочитать выбор. Попробуйте ещё раз.";
  } finally {
    busy.value = false;
  }
}
async function close() {
  revision++;
  opened.value = false;
  error.value = "";
  await nextTick();
  action.value?.focus();
}
function changeEdition() {
  revision++;
  documents.value = {};
  attempted.value = false;
  error.value = "";
  message.value = "";
}
async function choose(role: DocumentRole) {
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
  if (busy.value) return;
  attempted.value = true;
  error.value = "";
  message.value = "";
  if (missing.value.length) return;
  busy.value = true;
  revision++;
  const selection = { edition: edition.value, documents: documents.value };
  try {
    const failure = await verifyOwn(selection.edition, selection.documents);
    if (!active) return;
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
    if (!active) return;
    await store.putOwnBook(selection);
    saved.value = true;
    savedEdition.value = selection.edition;
    message.value = "Выбор сохранён.";
  } catch (caught) {
    noteStorageFailure(caught);
    error.value = "Не удалось сохранить выбор. Попробуйте ещё раз.";
  } finally {
    busy.value = false;
  }
}
async function importBook() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  message.value = "Читаем файлы…";
  try {
    const selection = await (await getStore()).getOwnBook();
    if (
      !selection ||
      selection.edition !== "golitsynsky-9" ||
      missingRoles(selection.edition, selection.documents).length
    ) {
      error.value = "Сохранённый выбор изменился. Откройте форму заново.";
      return;
    }
    const { readOwnPack, OwnPackError } = await import("../own/add-own");
    try {
      const pack = await readOwnPack(selection.documents);
      await library.addOwn(pack, selection.documents);
      if (active) message.value = "Книга добавлена в библиотеку.";
    } catch (caught) {
      if (!active) return;
      if (caught instanceof OwnPackError)
        error.value = `Не удалось прочитать книгу: ${caught.details}`;
      else if (caught && typeof caught === "object" && "role" in caught && "reason" in caught) {
        const role = caught.role as DocumentRole;
        const detail =
          caught.reason === "mismatch"
            ? "Файл не соответствует выбранному изданию."
            : "Не удалось прочитать файл.";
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
    <h2 id="own-books-heading">Свои книги</h2>
    <p v-if="!supported">Выбор файлов доступен в Chrome и Edge на компьютере.</p>
    <template v-else>
      <button v-if="!opened" ref="action" type="button" :aria-disabled="busy" @click="open">
        Добавить свою книгу
      </button>
      <form v-else @submit.prevent="save">
        <p v-if="edition === 'golitsynsky-9'">
          Сохраните выбор, чтобы прочитать поддерживаемое издание.
        </p>
        <p v-else>Упражнения из этих файлов станут доступны, когда появится чтение книг.</p>
        <label for="own-edition">Издание</label>
        <select
          id="own-edition"
          ref="editionInput"
          v-model="edition"
          :disabled="busy"
          @change="changeEdition"
        >
          <option v-for="item in editions" :key="item.id" :value="item.id">{{ item.title }}</option>
        </select>
        <div v-for="role in current.roles" :key="role" class="document">
          <button
            type="button"
            :disabled="busy"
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
          <button ref="saveButton" type="submit" :aria-disabled="busy">Сохранить выбор</button>
          <button
            v-if="savedEdition === 'golitsynsky-9' && edition === 'golitsynsky-9'"
            type="button"
            :aria-disabled="busy"
            aria-describedby="own-import-description"
            @click="importBook"
          >
            Прочитать и добавить
          </button>
          <button v-if="saved" ref="clearButton" type="button" :aria-disabled="busy" @click="clear">
            Удалить выбор
          </button>
          <button type="button" :disabled="busy" @click="close">Закрыть</button>
        </div>
        <p
          v-if="savedEdition === 'golitsynsky-9' && edition === 'golitsynsky-9'"
          id="own-import-description"
        >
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
  margin-top: 0.25rem;
  max-width: 100%;
}
.document {
  margin-top: 0.75rem;
}
.document span {
  margin-left: 0.5rem;
  overflow-wrap: anywhere;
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
