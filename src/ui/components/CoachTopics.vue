<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useCoach } from "../coach";
import { isDone } from "../demo/program";
import { noteStorageFailure } from "../storage";

const { book, rows, today, choose } = useCoach();
const router = useRouter();
const failed = ref<string>();
const words = { new: "не начата", started: "в процессе", passed: "✓ пройдена" } as const;
async function focus(id: string) {
  try {
    await choose(id);
    failed.value = undefined;
    await router.push("/");
  } catch (error) {
    failed.value = id;
    noteStorageFailure(error);
  }
}
</script>

<template>
  <section v-if="book" class="coach card">
    <h2>{{ book.title }}</h2>
    <ul>
      <li v-for="row in rows" :key="row.topic.id">
        <component
          :is="row.progress.passed ? 'div' : 'button'"
          :type="row.progress.passed ? undefined : 'button'"
          @click="row.progress.passed ? undefined : focus(row.topic.id)"
        >
          {{ row.topic.title }} · {{ words[row.progress.state] }} · курс
          {{ row.progress.lead.done }} из {{ row.progress.lead.total }} · практика
          {{
            row.waived
              ? row.progress.drills.done
              : Math.min(row.progress.drills.done, row.progress.drills.needed)
          }}
          из {{ row.waived ? row.progress.drills.total : row.progress.drills.needed }}
          <span v-if="today === row">· тема дня</span>
        </component>
        <p v-if="row.waived">
          Пройдена без упражнений; практика для закрепления.
          <template v-if="row.needsBook">Добавьте Голицынского для практики.</template>
        </p>
        <p v-if="row.weak">Тема может не совпадать с упражнениями</p>
        <ul>
          <li v-for="link in row.links" :key="link.exercise">
            <RouterLink :to="`/study/${link.pack}/${link.unit}?ex=${link.exercise}`"
              >{{ isDone(link.pack, link.exercise) ? "✓" : "○" }} Упр. {{ link.exercise }} —
              {{ isDone(link.pack, link.exercise) ? "сделано" : "не сделано" }}</RouterLink
            >
          </li>
        </ul>
        <p v-if="failed === row.topic.id" role="alert">
          Выбор темы не удалось сохранить. Попробуйте ещё раз.
        </p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.coach {
  margin: 1.5rem 0;
  padding: 1rem;
}
</style>
