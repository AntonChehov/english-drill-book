<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import BookCards from "../components/BookCards.vue";
import LibraryFailure from "../components/LibraryFailure.vue";
import OwnBook from "../components/OwnBook.vue";
import { useStoredProgress } from "../demo/program";
import { useLibrary } from "../library/library";

const library = useLibrary();
const route = useRoute();
useStoredProgress();
const unreadable = computed(() =>
  library.unreadable.filter((book) => !["demo-course", "demo-drills"].includes(book.id)),
);
</script>

<template>
  <h1>Библиотека</h1>
  <LibraryFailure />
  <OwnBook :open-on-ready="route.query.add === '1'" />
  <BookCards
    v-if="library.ownBooks.length || unreadable.length"
    :books="library.ownBooks"
    :unreadable="unreadable"
  />
</template>
