<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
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
const supported = canPickPdf();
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
  <h1>Библиотека</h1>
  <LibraryFailure />
  <p v-if="library.status === 'loading'" role="status">Загружаем библиотеку…</p>
  <template v-if="library.status === 'ready'">
    <p v-if="!supported">Добавить свои книги можно в Chrome или Edge на компьютере.</p>
    <DemoBooks catalogue />
    <BookCards
      :books="library.ownBooks"
      :unreadable="unreadable"
      :missing="missing"
      :can-add="supported"
      catalogue
      @add="(id, trigger) => ownBook?.openEdition(id, trigger)"
    />
  </template>
  <OwnBook ref="ownBook" :open-on-ready="route.query.add === '1'" catalogue />
</template>
