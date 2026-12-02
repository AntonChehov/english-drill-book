<script setup lang="ts">
// The start screen, which is Today. While the demo books are added the demo program is active and
// shown above them with the checklist of the day; the done states and the focus are read on start,
// when the books change and whenever the store may have changed.
import { useTemplateRef } from "vue";
import DailyChecklist from "../components/DailyChecklist.vue";
import DemoBooks from "../components/DemoBooks.vue";
import LibraryFailure from "../components/LibraryFailure.vue";
import ProgramToday from "../components/ProgramToday.vue";
import { useStoredProgress } from "../demo/program";
import { useLibrary } from "../library/library";
import BookCards from "../components/BookCards.vue";

const program = useTemplateRef<InstanceType<typeof ProgramToday>>("program");

const library = useLibrary();
const books = useStoredProgress();
</script>

<template>
  <h1>English Drill Book</h1>
  <p class="lead">
    Тренажёр английской грамматики по вашим рабочим тетрадям: страницы книги рядом с упражнениями,
    проверка ответов и память о том, что уже сделано.
  </p>
  <template v-if="books !== undefined">
    <ProgramToday ref="program" :books="books" />
    <DailyChecklist />
  </template>
  <LibraryFailure />
  <DemoBooks @added="program?.focus()" />
  <BookCards
    v-if="
      library.ownBooks.length ||
      library.unreadable.some((book) => !['demo-course', 'demo-drills'].includes(book.id))
    "
    :books="library.ownBooks"
    :unreadable="
      library.unreadable.filter((book) => !['demo-course', 'demo-drills'].includes(book.id))
    "
  />
  <section v-if="library.demoOffered" class="own-books card">
    <h2>Свои книги</h2>
    <p>Свои книги можно будет добавить в следующей версии.</p>
  </section>
</template>

<style scoped>
.lead {
  color: var(--color-muted);
  margin: 0;
}
.own-books {
  padding: 1rem;
  margin: 1.5rem 0;
}
.own-books h2 {
  font-size: 1.25rem;
  margin: 0 0 0.75rem;
}
.own-books p {
  margin: 0;
}
</style>
