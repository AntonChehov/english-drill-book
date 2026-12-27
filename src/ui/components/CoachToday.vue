<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import type { useCoach } from "../coach";
import { isDone } from "../demo/program";
import { noteStorageFailure } from "../storage";

const props = defineProps<{ coach: ReturnType<typeof useCoach> }>();
const { book, rows, editions, today, select } = props.coach;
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
async function change(id: string) {
  try {
    await select(id);
    failed.value = false;
  } catch (error) {
    failed.value = true;
    noteStorageFailure(error);
  }
}
const stateWords = { new: "не начата", started: "в процессе", passed: "пройдена" } as const;
</script>

<template>
  <section v-if="book" class="coach card" aria-label="Сегодня: учебный план">
    <div class="head">
      <h2 id="coach-heading">Сегодня</h2>
      <RouterLink to="/topics">другая тема</RouterLink>
    </div>
    <template v-if="today">
      <p class="where">{{ book.title }} · юнит {{ today.unit.id }}</p>
      <h3>{{ today.topic.title }}</h3>
      <div class="step">
        <h4>
          1. Мёрфи: правило и упражнения · {{ today.progress.lead.done }} /
          {{ today.progress.lead.total }}
        </h4>
        <RouterLink v-if="nextTarget" class="action open" :to="nextTarget">Открыть юнит</RouterLink>
        <ul class="chips">
          <li v-for="exercise in today.unit.exercises" :key="exercise">
            <RouterLink
              class="chip"
              :class="{ done: isDone(book.id, exercise) }"
              :to="`/study/${book.id}/${today.unit.id}?ex=${exercise}`"
              :aria-label="`Упражнение ${exercise}, ${isDone(book.id, exercise) ? 'сделано' : 'не сделано'}`"
            >
              <span v-if="isDone(book.id, exercise)" aria-hidden="true">✓ </span>{{ exercise }}
            </RouterLink>
          </li>
        </ul>
      </div>
      <div class="step">
        <h4>
          2. Голицынский: закрепление ·
          {{ Math.min(today.progress.drills.done, today.progress.drills.needed) }} /
          {{ today.progress.drills.needed }} для зачёта
        </h4>
        <p v-if="today.needsBook">Добавьте Голицынского для практики.</p>
        <ul class="chips">
          <li v-for="link in today.links" :key="link.exercise">
            <RouterLink
              class="chip"
              :class="{ done: isDone(link.pack, link.exercise) }"
              :to="`/study/${link.pack}/${link.unit}?ex=${link.exercise}`"
              :aria-label="`Упр. ${link.exercise}, ${isDone(link.pack, link.exercise) ? 'сделано' : 'не сделано'}`"
            >
              <span v-if="isDone(link.pack, link.exercise)" aria-hidden="true">✓ </span>Упр.
              {{ link.exercise }}
            </RouterLink>
          </li>
        </ul>
        <p v-if="today.progress.drills.total > today.progress.drills.needed" class="note">
          можно больше: подобрано {{ today.progress.drills.total }}
        </p>
      </div>
      <p v-if="today.weak" class="note">Тема может не совпадать с упражнениями</p>
      <p class="status">
        Статус темы: <span class="badge">{{ stateWords[today.progress.state] }}</span>
      </p>
    </template>
    <p v-else>Все темы книги пройдены.</p>
    <div v-for="row in rows.filter((item) => item.waived)" :key="row.topic.id" class="step">
      <h3>{{ row.topic.title }}</h3>
      <p>
        Пройдена без упражнений; практика для закрепления.
        <template v-if="row.needsBook">Добавьте Голицынского для практики.</template>
      </p>
      <p v-if="row.weak">Тема может не совпадать с упражнениями</p>
      <ul class="chips">
        <li v-for="link in row.links" :key="link.exercise">
          <RouterLink class="chip" :to="`/study/${link.pack}/${link.unit}?ex=${link.exercise}`"
            >Упр. {{ link.exercise }}</RouterLink
          >
        </li>
      </ul>
    </div>
  </section>
  <div class="sidebar">
    <slot />
    <section v-if="book" class="progress card" aria-labelledby="progress-heading">
      <h2 id="progress-heading">Прогресс по учебникам</h2>
      <p v-if="failed" role="alert">Выбор книги не удалось сохранить. Попробуйте ещё раз.</p>
      <ul class="editions">
        <li v-for="edition in editions" :key="edition.book.id">
          <button
            type="button"
            class="edition"
            :aria-pressed="edition.book.id === book.id"
            @click="change(edition.book.id)"
          >
            <span
              >{{ edition.book.id === book.id ? "✓ " : "" }}{{ edition.book.title
              }}<span v-if="edition.book.id === book.id" class="visually-hidden">
                — выбрана</span
              ></span
            >
            <span>{{ edition.passed }} / {{ edition.rows.length }} тем</span>
            <span class="bar" aria-hidden="true"
              ><span
                :style="{
                  width: `${edition.rows.length ? (edition.passed / edition.rows.length) * 100 : 0}%`,
                }"
            /></span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.card {
  margin: 1.5rem 0 0;
  padding: 1rem;
}
h2 {
  font-size: 1.25rem;
  line-height: 1.3;
  margin: 0 0 0.75rem;
}
h3 {
  font-size: 1.125rem;
  margin: 0;
}
h4 {
  font-size: 1rem;
  margin: 0 0 0.5rem;
}
p {
  margin: 0;
}
.head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  margin-bottom: 0.75rem;
}
.head h2 {
  margin: 0;
}
.where,
.note {
  color: var(--color-muted);
  font-size: 0.9375rem;
}
.where {
  margin-bottom: 0.25rem;
}
.step {
  margin-top: 1rem;
}
@media (hover: hover) {
  .step:hover {
    background: var(--color-surface-muted);
  }
}
.open {
  display: inline-block;
  text-decoration: none;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  list-style: none;
  margin: 0.75rem 0 0;
  padding: 0;
}
.chip {
  border: 1px solid var(--color-border-strong);
  border-radius: 999px;
  display: inline-block;
  padding: 0.25rem 0.75rem;
  text-decoration: none;
}
.chip.done {
  background: var(--color-ok-soft);
  border-color: var(--color-ok);
  color: var(--color-ok);
}
.note,
.status {
  margin-top: 0.75rem;
}
.badge {
  background: var(--color-accent-soft);
  border-radius: 0.375rem;
  padding: 0.125rem 0.5rem;
}
.editions {
  list-style: none;
  margin: 0;
  padding: 0;
}
.edition {
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  color: inherit;
  cursor: pointer;
  display: grid;
  gap: 0.4rem;
  margin-top: 0.5rem;
  padding: 0.75rem;
  text-align: left;
  width: 100%;
}
.edition[aria-pressed="true"] {
  border-color: var(--color-accent);
}
.bar {
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  height: 0.5rem;
  overflow: hidden;
}
.bar span {
  background: var(--color-accent);
  display: block;
  height: 100%;
}
</style>
