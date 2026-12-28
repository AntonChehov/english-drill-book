<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, useTemplateRef, watch } from "vue";
import { useLibrary } from "../library/library";
import BookCards from "./BookCards.vue";
import { demoBooks } from "../../domain/books/demo/profiles";

const props = defineProps<{ catalogue?: boolean }>();

const library = useLibrary();
const emit = defineEmits<{ added: []; removed: [] }>();
const section = useTemplateRef<HTMLElement>("section");
const heading = useTemplateRef<HTMLHeadingElement>("heading");
const action = useTemplateRef<HTMLButtonElement>("action");
const confirmButton = useTemplateRef<HTMLButtonElement>("confirmButton");
const remove = useTemplateRef<HTMLButtonElement>("remove");
const cancelButton = useTemplateRef<HTMLButtonElement>("cancelButton");
const confirming = ref(false);
let confirmedInstallations: Readonly<Record<string, string | null>> | undefined;
const removing = ref(false);
const failed = ref(false);
const replaced = ref(false);
const reading = computed(() => library.adding.phase === "reading");
const retrying = computed(
  () =>
    library.adding.phase === "failed" ||
    (library.adding.phase === "reading" && library.adding.retry),
);
const demoUnreadable = computed(() =>
  library.unreadable.filter(({ id }) => id === "demo-course" || id === "demo-drills"),
);
const repairRetry = computed(
  () =>
    library.adding.phase !== "idle" &&
    (library.adding.phase === "failed" || library.adding.retry) &&
    library.adding.expected !== undefined &&
    (library.status === "ready" || props.catalogue) &&
    library.storedDemoIds.length > 0,
);
const showOffer = computed(
  () =>
    library.demoOffered ||
    (props.catalogue &&
      library.status !== "ready" &&
      library.storedDemoIds.length === 0 &&
      library.books.length === 0 &&
      library.unreadable.length === 0) ||
    repairRetry.value ||
    ((library.status === "ready" || props.catalogue) &&
      library.program === undefined &&
      library.ownBooks.length === 0 &&
      library.unreadable.length === demoUnreadable.value.length &&
      (library.demoBooks.length > 0 || demoUnreadable.value.length > 0)),
);
watch(
  () => [library.books, library.unreadable] as const,
  async () => {
    const focused = document.activeElement;
    if (!focused || !section.value?.contains(focused)) return;
    await nextTick();
    if (focused.isConnected || document.activeElement !== document.body) return;
    if (action.value) action.value.focus();
    else if (heading.value) heading.value.focus();
    else if (props.catalogue) emit("removed");
  },
);
async function add() {
  if (reading.value || (props.catalogue && library.status !== "ready")) return;
  const focused = document.activeElement === action.value;
  const added = await library.addDemo();
  await nextTick();
  if (added) {
    if (props.catalogue && focused && document.activeElement === document.body)
      heading.value?.focus();
    emit("added");
  } else if (!props.catalogue || (focused && document.activeElement === document.body))
    action.value?.focus();
}
async function ask() {
  if (library.status !== "ready") return;
  confirmedInstallations = Object.fromEntries(
    library.storedDemoIds.map((id) => [id, library.installations[id] ?? null]),
  );
  confirming.value = true;
  failed.value = false;
  replaced.value = false;
  await nextTick();
  cancelButton.value?.focus();
}
async function cancel() {
  if (removing.value) return;
  confirming.value = false;
  confirmedInstallations = undefined;
  await nextTick();
  remove.value?.focus();
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && confirming.value && !removing.value) {
    event.preventDefault();
    void cancel();
  }
}
watch(confirming, (open) => {
  if (open) document.addEventListener("keydown", onKeydown);
  else document.removeEventListener("keydown", onKeydown);
});
watch(
  () => [library.storedDemoIds, library.installations] as const,
  async ([ids, installations]) => {
    if (confirmedInstallations === undefined) return;
    if (
      ids.length !== Object.keys(confirmedInstallations).length ||
      ids.some(
        (id) =>
          !Object.hasOwn(confirmedInstallations!, id) ||
          installations[id] !== confirmedInstallations![id],
      )
    ) {
      const focused =
        document.activeElement === confirmButton.value ||
        document.activeElement === cancelButton.value;
      confirming.value = false;
      confirmedInstallations = undefined;
      if (!removing.value && ids.length) replaced.value = true;
      await nextTick();
      if (focused && document.activeElement === document.body) {
        if (remove.value) remove.value.focus();
        else if (action.value) action.value.focus();
        else if (props.catalogue) emit("removed");
      }
    }
  },
  { flush: "sync" },
);
onUnmounted(() => document.removeEventListener("keydown", onKeydown));
function readFailed() {
  return library.status === "failed";
}
async function confirm() {
  if (removing.value || library.status !== "ready" || confirmedInstallations === undefined) return;
  const expected = confirmedInstallations;
  const focused = document.activeElement === confirmButton.value;
  removing.value = true;
  try {
    const removed = await library.removeDemo(expected);
    if (!removed) {
      await library.load();
      if (readFailed()) failed.value = true;
      else replaced.value = library.storedDemoIds.length > 0;
    }
    confirming.value = false;
    confirmedInstallations = undefined;
    await nextTick();
    if (focused && document.activeElement === document.body) {
      if (action.value) action.value.focus();
      else if (remove.value) remove.value.focus();
      else if (props.catalogue) emit("removed");
    }
  } catch {
    failed.value = true;
  } finally {
    removing.value = false;
  }
}
</script>

<template>
  <section
    v-if="showOffer || library.storedDemoIds.length"
    ref="section"
    class="demo"
    :class="{ 'offer card': showOffer }"
    aria-labelledby="demo-heading"
  >
    <h2 id="demo-heading" ref="heading" tabindex="-1">
      {{ library.program ? "Демо-книги добавлены" : "Демо-книги" }}
    </h2>
    <p v-if="showOffer">
      Две короткие книги, написанные для этого приложения: курс грамматики и сборник упражнений к
      нему. Файлы загружаются с этого сайта, выбирать ничего не нужно.
    </p>
    <ul v-if="catalogue && showOffer && !library.storedDemoIds.length" class="demo-list">
      <li v-for="{ profile } in demoBooks" :key="profile.id">
        <strong lang="en">{{ profile.title }}</strong>
        <p>{{ profile.source.authors.join(", ") }} · {{ profile.source.edition }}-е издание</p>
        <p>Не добавлена</p>
      </li>
    </ul>
    <p v-if="library.adding.phase === 'failed'" class="failure" role="alert">
      {{ library.adding.message }}
    </p>
    <button
      v-if="showOffer"
      ref="action"
      type="button"
      class="action"
      :aria-disabled="reading || (catalogue && library.status !== 'ready') || undefined"
      @click="add"
    >
      {{ retrying ? "Попробовать ещё раз" : "Попробовать демо" }}
    </button>
    <p class="status" role="status">
      {{ library.adding.phase === "reading" ? library.adding.message : "" }}
    </p>
    <p v-if="library.program" class="kept">
      Обе книги прочитаны и сохранены в этом браузере: они останутся здесь и после перезагрузки
      страницы. Выберите раздел, чтобы открыть его страницы и упражнения.
    </p>
    <BookCards
      v-if="library.demoBooks.length || demoUnreadable.length"
      :books="library.demoBooks"
      :unreadable="demoUnreadable"
      :catalogue="catalogue"
    />
    <div v-if="library.storedDemoIds.length" class="removal">
      <button
        v-if="!confirming"
        ref="remove"
        type="button"
        :aria-disabled="library.status !== 'ready' || undefined"
        @click="ask"
      >
        Убрать демо
      </button>
      <template v-else>
        <p>Убрать демо и его прогресс?</p>
        <button
          ref="confirmButton"
          type="button"
          :aria-disabled="removing || library.status !== 'ready' || undefined"
          @click="confirm"
        >
          Да, убрать
        </button>
        <button
          ref="cancelButton"
          type="button"
          :aria-disabled="removing || undefined"
          @click="cancel"
        >
          Отмена
        </button>
      </template>
      <p v-if="failed" role="alert" class="failure">Демо не удалось убрать. Попробуйте ещё раз.</p>
      <p v-if="replaced" role="alert" class="failure">
        Демо изменилось в другой вкладке. Ничего не удалено. Подтвердите удаление ещё раз.
      </p>
    </div>
  </section>
</template>

<style scoped>
.demo {
  margin: 1.5rem 0;
}

.demo-list {
  list-style: none;
  padding: 0;
}
.demo-list li {
  border-top: 1px solid var(--color-border);
  padding: 0.75rem 0;
}
.demo-list p {
  margin: 0.25rem 0;
}

.offer {
  padding: 1rem;
}

h2 {
  font-size: 1.25rem;
  line-height: 1.3;
  margin: 0 0 0.75rem;
}

.action[aria-disabled="true"] {
  background: var(--color-surface-muted);
  color: var(--color-muted);
  cursor: progress;
}

.removal button[aria-disabled="true"] {
  color: var(--color-muted);
  cursor: progress;
}

.status {
  margin: 0.75rem 0 0;
}

.status:empty {
  margin: 0;
}

.failure {
  border-left: 4px solid var(--color-error);
  margin: 0 0 0.75rem;
  padding: 0.25rem 0 0.25rem 0.75rem;
}

.kept {
  color: var(--color-muted);
  margin: 0;
}
.removal {
  margin-top: 1rem;
}
.removal p {
  margin: 0 0 0.5rem;
}
.removal button + button {
  margin-left: 0.5rem;
}
</style>
