<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import { useCoach } from "../coach";
import { isDone } from "../demo/program";
import { noteStorageFailure } from "../storage";

const { books, book, rows, today, select } = useCoach();
const failed = ref(false);
const nextTarget = computed(() => {
  const row = today.value;
  const next = row?.progress.next;
  if (!row || !next) return undefined;
  const unit =
    next.pack === row.topic.lead.pack
      ? row.unit.id
      : row.links.find((link) => link.exercise === next.exercise)!.unit;
  return `/study/${next.pack}/${unit}?ex=${next.exercise}`;
});
async function change(event: Event) {
  const element = event.target as HTMLSelectElement;
  try {
    await select(element.value);
    failed.value = false;
  } catch (error) {
    element.value = book.value?.id ?? "";
    failed.value = true;
    noteStorageFailure(error);
  }
}
</script>

<template>
  <section v-if="book" class="coach card" aria-labelledby="coach-heading">
    <h2 id="coach-heading">Учебный план</h2>
    <label
      >Книга
      <select :value="book.id" @change="change">
        <option v-for="item in books" :key="item.id" :value="item.id">{{ item.title }}</option>
      </select></label
    >
    <p v-if="failed" role="alert">Выбор книги не удалось сохранить. Попробуйте ещё раз.</p>
    <p>Пройдено {{ rows.filter((row) => row.progress.passed).length }} из {{ rows.length }} тем</p>
    <template v-if="today">
      <p>
        {{ { new: "не начата", started: "в процессе", passed: "пройдена" }[today.progress.state] }}
      </p>
      <h3>{{ today.topic.title }}</h3>
      <RouterLink to="/topics">другая тема</RouterLink>
      <p>
        Курс {{ today.progress.lead.done }} из {{ today.progress.lead.total }} · практика
        {{ Math.min(today.progress.drills.done, today.progress.drills.needed) }} из
        {{ today.progress.drills.needed }}
      </p>
      <RouterLink v-if="nextTarget" :to="nextTarget">Открыть раздел</RouterLink>
      <ul>
        <li v-for="exercise in today.unit.exercises" :key="exercise">
          <RouterLink :to="`/study/${book.id}/${today.unit.id}?ex=${exercise}`"
            >{{ isDone(book.id, exercise) ? "✓" : "○" }} Упр. {{ exercise }} —
            {{ isDone(book.id, exercise) ? "сделано" : "не сделано" }}</RouterLink
          >
        </li>
      </ul>
      <p v-if="today.weak">Тема может не совпадать с упражнениями</p>
      <ul>
        <li v-for="link in today.links" :key="link.exercise">
          <RouterLink :to="`/study/${link.pack}/${link.unit}?ex=${link.exercise}`"
            >{{ isDone(link.pack, link.exercise) ? "✓" : "○" }} Упр. {{ link.exercise }} —
            {{ isDone(link.pack, link.exercise) ? "сделано" : "не сделано" }}</RouterLink
          >
        </li>
      </ul>
    </template>
    <p v-else>Все темы книги пройдены.</p>
    <div v-for="row in rows.filter((item) => item.waived)" :key="row.topic.id">
      <h3>{{ row.topic.title }}</h3>
      <p>
        Пройдена без упражнений; практика для закрепления.
        <template v-if="row.needsBook">Добавьте Голицынского для практики.</template>
      </p>
      <p v-if="row.weak">Тема может не совпадать с упражнениями</p>
      <ul>
        <li v-for="link in row.links" :key="link.exercise">
          <RouterLink :to="`/study/${link.pack}/${link.unit}?ex=${link.exercise}`"
            >Упр. {{ link.exercise }}</RouterLink
          >
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.coach {
  margin: 1.5rem 0;
  padding: 1rem;
}
select {
  max-width: 100%;
}
</style>
