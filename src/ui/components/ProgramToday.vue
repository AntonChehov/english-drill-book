<script setup lang="ts">
// Today with the demo program: the goal with the current level and the share of each level, and
// today's topic with its course unit and drill exercises as links into Study. The done states and
// the focus are read by the start screen.
import { computed, useTemplateRef } from "vue";
import { RouterLink } from "vue-router";
import { currentLevel, levelShares } from "../../domain/programs";
import ProgramGoal from "./ProgramGoal.vue";
import { isDone, useProgram } from "../demo/program";
import type { BookSummary } from "../library/library";

const props = defineProps<{ books: readonly BookSummary[] }>();

const heading = useTemplateRef<HTMLElement>("heading");
/** Moves the focus to «Сегодня», just before the main action, once the demo is added. */
defineExpose({ focus: () => heading.value?.focus() });

const {
  program,
  bookOf,
  leadUnit,
  unitOf,
  progress,
  passed,
  today: todayIndex,
} = useProgram(() => props.books);
const { levelThreshold, plusThreshold } = program.rules;

const shares = computed(() => levelShares(program.scale, program.topics, passed));
const level = computed(() => currentLevel(shares.value, levelThreshold, plusThreshold));

const today = computed(() => {
  const topic = program.topics[todayIndex.value];
  if (topic === undefined) return undefined;
  const unit = leadUnit(topic);
  const current = progress.value.get(topic)!;
  // A topic not passed has an exercise not done.
  const next = current.next!;
  return {
    topic,
    unit,
    book: bookOf(topic.lead.pack).title,
    progress: current,
    // More drills done than needed count as enough, not as "3 of 2".
    drillsDone: Math.min(current.drills.done, current.drills.needed),
    next: `/study/${next.pack}/${unitOf(next.pack, next.exercise).id}?ex=${next.exercise}`,
    drills: topic.supplements.map(({ pack, exercise }) => ({
      pack,
      exercise,
      unit: unitOf(pack, exercise).id,
      done: isDone(pack, exercise),
    })),
  };
});

const stateWords = { new: "не начата", started: "в процессе", passed: "пройдена" } as const;
</script>

<template>
  <ProgramGoal
    heading-id="goal-heading"
    heading="Цель"
    :target="program.goal"
    :shares="shares"
    :level="level"
    :threshold="levelThreshold"
  />

  <section class="today card" aria-labelledby="today-heading">
    <div class="today-head">
      <h2 id="today-heading" ref="heading" tabindex="-1">Сегодня</h2>
      <RouterLink class="other" to="/topics">другая тема</RouterLink>
    </div>
    <p v-if="today === undefined">Программа пройдена: все темы зачтены.</p>
    <template v-else>
      <p class="where">
        <span lang="en">{{ today.book }}</span> · раздел&nbsp;{{ today.unit.id }}
      </p>
      <h3>
        {{ today.topic.title }} <span class="tag">{{ today.topic.level }}</span>
      </h3>
      <p class="state">{{ stateWords[today.progress.state] }}</p>
      <RouterLink class="action open" :to="today.next">Открыть раздел</RouterLink>

      <div class="step">
        <h4>
          1. Курс: правило и упражнения · сделано {{ today.progress.lead.done }} из
          {{ today.progress.lead.total }}
        </h4>
        <ul class="chips">
          <li v-for="exercise in today.unit.exercises" :key="exercise">
            <RouterLink
              class="chip"
              :class="{ done: isDone(today.topic.lead.pack, exercise) }"
              :to="`/study/${today.topic.lead.pack}/${today.unit.id}?ex=${exercise}`"
              :aria-label="`Упражнение ${exercise}, ${isDone(today.topic.lead.pack, exercise) ? 'сделано' : 'не сделано'}`"
            >
              <span v-if="isDone(today.topic.lead.pack, exercise)" aria-hidden="true">✓ </span
              >{{ exercise }}
            </RouterLink>
          </li>
        </ul>
      </div>

      <div class="step">
        <h4>
          2. Сборник упражнений: практика · сделано {{ today.drillsDone }} из
          {{ today.progress.drills.needed }} нужных
        </h4>
        <ul class="chips">
          <li v-for="drill in today.drills" :key="`${drill.pack}/${drill.exercise}`">
            <RouterLink
              class="chip"
              :class="{ done: drill.done }"
              :to="`/study/${drill.pack}/${drill.unit}?ex=${drill.exercise}`"
              :aria-label="`Упр. ${drill.exercise}, ${drill.done ? 'сделано' : 'не сделано'}`"
            >
              <span v-if="drill.done" aria-hidden="true">✓ </span>Упр. {{ drill.exercise }}
            </RouterLink>
          </li>
        </ul>
        <p v-if="today.progress.drills.total > today.progress.drills.needed" class="note">
          Для зачёта темы достаточно {{ today.progress.drills.needed }} из
          {{ today.progress.drills.total }}.
        </p>
      </div>
    </template>
  </section>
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
  margin: 1rem 0 0.5rem;
}

p {
  margin: 0;
}

.note,
.where,
.state {
  color: var(--color-muted);
  font-size: 0.9375rem;
}

.where {
  margin-bottom: 0.25rem;
}

.tag {
  border: 1px solid var(--color-border-strong);
  border-radius: 999px;
  font-size: 0.8125rem;
  font-weight: 600;
  padding: 0 0.5rem;
  vertical-align: middle;
}

.open {
  display: inline-block;
  margin-top: 0.75rem;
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
  font-variant-numeric: tabular-nums;
  padding: 0.25rem 0.75rem;
  text-decoration: none;
}

.chip.done {
  background: var(--color-ok-soft);
  border-color: var(--color-ok);
  color: var(--color-ok);
}

.today-head {
  align-items: baseline;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}

.today-head h2 {
  margin: 0;
}

.step {
  border-radius: 0.5rem;
  margin: 0.5rem -0.5rem 0;
  padding: 0.25rem 0.5rem 0.5rem;
}

.step h4 {
  margin-top: 0.5rem;
}

/* The item under the pointer is highlighted; no tooltip. */
@media (hover: hover) {
  .step:hover {
    background: var(--color-surface-muted);
  }
}

.chips + .note {
  margin-top: 0.5rem;
}
</style>
