<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { editions } from "../../domain/books/own";
import { canPickPdf } from "../../storage/pdf/picker";
import { useRoute } from "vue-router";
import BookCards from "../components/BookCards.vue";
import DemoBooks from "../components/DemoBooks.vue";
import LibraryFailure from "../components/LibraryFailure.vue";
import OwnBook from "../components/OwnBook.vue";
import { useStoredProgress } from "../demo/program";
import { useLibrary } from "../library/library";

const library = useLibrary();
const route = useRoute();
const ownBook = useTemplateRef<InstanceType<typeof OwnBook>>("ownBook");
const heading = useTemplateRef<HTMLHeadingElement>("heading");
const missingCards = useTemplateRef<HTMLElement>("missingCards");
const storedCards = useTemplateRef<HTMLElement>("storedCards");
const supported = canPickPdf();
const loaded = ref(library.status === "ready");
watch(
  () => library.status,
  (status) => {
    if (status === "ready") loaded.value = true;
  },
);
watch(
  () => [library.books, library.unreadable] as const,
  async () => {
    const focused = document.activeElement;
    if (
      !focused ||
      !(missingCards.value?.contains(focused) || storedCards.value?.contains(focused))
    )
      return;
    await nextTick();
    if (!focused.isConnected && document.activeElement === document.body) heading.value?.focus();
  },
);
const missing = computed(() =>
  editions.filter(
    ({ id }) =>
      !library.books.some((book) => book.id === id) &&
      !library.unreadable.some((book) => book.id === id),
  ),
);
useStoredProgress();
const unreadable = computed(() =>
  library.unreadable.filter((book) => !["demo-course", "demo-drills"].includes(book.id)),
);
</script>

<template>
  <h1 ref="heading" tabindex="-1">Библиотека</h1>
  <LibraryFailure />
  <p v-if="library.status === 'loading' && !loaded" role="status">Загружаем библиотеку…</p>
  <div v-if="loaded">
    <p v-if="!supported">
      Этот браузер не может сохранить доступ к файлам. Добавить свои книги можно в Chrome или Edge
      на компьютере.
    </p>
    <div ref="missingCards">
      <BookCards
        v-if="supported"
        :books="[]"
        :missing="missing"
        :add-disabled="library.status !== 'ready'"
        can-add
        catalogue
        @add="(id, trigger) => ownBook?.openEdition(id, trigger)"
      />
    </div>
    <DemoBooks catalogue @removed="heading?.focus()" />
    <div ref="storedCards">
      <BookCards :books="library.ownBooks" :unreadable="unreadable" catalogue />
    </div>
  </div>
  <OwnBook ref="ownBook" :open-on-ready="route.query.add === '1'" catalogue />
</template>
