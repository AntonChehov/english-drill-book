<script setup lang="ts">
// The start screen, which is Today. While the demo books are added the demo program is active and
// shown above them with the checklist of the day; the done states and the focus are read on start,
// when the books change and whenever the store may have changed.
import { useTemplateRef } from "vue";
import { useRouter } from "vue-router";
import DailyChecklist from "../components/DailyChecklist.vue";
import CoachToday from "../components/CoachToday.vue";
import { coachBooks } from "../../domain/programs/coach";
import { computed } from "vue";
import DemoBooks from "../components/DemoBooks.vue";
import LibraryFailure from "../components/LibraryFailure.vue";
import { canPickPdf } from "../../storage/pdf/picker";
import ProgramToday from "../components/ProgramToday.vue";
import { useStoredProgress } from "../demo/program";
import { useLibrary } from "../library/library";
import BookCards from "../components/BookCards.vue";

const program = useTemplateRef<InstanceType<typeof ProgramToday>>("program");

const library = useLibrary();
const books = useStoredProgress();
const router = useRouter();
const supported = canPickPdf();
const hasCoach = computed(() =>
  library.books.some((book) => coachBooks.some((id) => id === book.id)),
);
</script>

<template>
  <h1>English Drill Book</h1>
  <p class="lead">
    Тренажёр английской грамматики по вашим рабочим тетрадям: страницы книги рядом с упражнениями,
    проверка ответов и память о том, что уже сделано.
  </p>
  <div
    v-if="books !== undefined || hasCoach"
    class="today-layout"
    :class="{ 'has-demo': books !== undefined }"
  >
    <ProgramToday v-if="books !== undefined" ref="program" :books="books" />
    <CoachToday v-if="hasCoach">
      <DailyChecklist :coach="true" />
    </CoachToday>
    <div v-else class="sidebar"><DailyChecklist /></div>
  </div>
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
  <section
    v-if="
      library.status === 'ready' &&
      !library.ownBooks.length &&
      !library.unreadable.some((book) => !['demo-course', 'demo-drills'].includes(book.id))
    "
    class="own-books card"
    aria-labelledby="own-offer-heading"
  >
    <h2 id="own-offer-heading">Свои книги</h2>
    <button v-if="supported" class="action" type="button" @click="router.push('/library?add=1')">
      Добавить свою книгу
    </button>
    <p v-else>Выбор файлов доступен в Chrome и Edge на компьютере.</p>
  </section>
</template>

<style scoped>
.lead {
  color: var(--color-muted);
  margin: 0;
}
.today-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
@media (min-width: 800px) {
  .today-layout {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    column-gap: 1.5rem;
  }
  .today-layout :deep(.goal) {
    grid-column: 1 / -1;
  }
  .today-layout :deep(.today),
  .today-layout :deep(.coach) {
    grid-column: 1;
  }
  .today-layout :deep(.sidebar) {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .today-layout.has-demo :deep(.sidebar) {
    grid-row: 2 / span 2;
  }
}
.own-books {
  margin: 1.5rem 0;
  padding: 1rem;
}
h2 {
  font-size: 1.25rem;
  margin: 0 0 0.75rem;
}
</style>
