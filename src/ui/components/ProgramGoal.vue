<script setup lang="ts">
import { computed } from "vue";
import { countOf } from "../../domain/plural";
import type { CurrentLevel } from "../../domain/programs/progress";

const props = defineProps<{
  headingId: string;
  heading: string;
  target: { from: string; to: string };
  shares: readonly { level: string; passed: number; total: number; share: number }[];
  level: CurrentLevel;
  threshold: number;
  coach?: boolean;
}>();
const levelText = computed(() => {
  const { index, plus } = props.level;
  const lowest = props.shares[0]!.level;
  if (index >= 0) return `${props.shares[index]!.level}${plus ? "+" : ""}`;
  return plus ? `почти ${lowest}` : `ниже ${lowest}`;
});
const percent = (share: number) => `${Math.round(share * 100)}%`;
const shareText = (share: number, cutoff: number) =>
  share < cutoff && Math.round(share * 100) >= cutoff * 100
    ? `< ${percent(cutoff)}`
    : percent(share);
</script>

<template>
  <section class="goal card" :aria-labelledby="headingId">
    <h2 :id="headingId">{{ heading }}</h2>
    <p class="level">
      Ваш уровень: <strong class="badge">{{ levelText }}</strong>
    </p>
    <p class="target">{{ target.from }} → {{ target.to }}</p>
    <ul class="ladder">
      <li v-for="row in shares" :key="row.level" class="rung">
        <span class="rung-level">{{ row.level }}</span>
        <span class="bar" aria-hidden="true">
          <span class="fill" :style="{ width: `${row.share * 100}%` }" />
          <span
            v-if="!coach || row.level !== target.to"
            class="mark"
            :style="{ left: percent(threshold) }"
          />
        </span>
        <span class="rung-count"
          >пройдено {{ row.passed }} из
          {{ countOf(row.total, coach ? ["юнита", "юнитов", "юнитов"] : ["темы", "тем", "тем"]) }} ·
          {{ shareText(row.share, coach && row.level === target.to ? 1 : threshold) }}</span
        >
      </li>
    </ul>
    <p v-if="coach" class="note">
      Для A1–B1 пройдите по {{ percent(threshold) }} юнитов на этом и каждом предыдущем уровне. Для
      B2 завершите оба учебника Мёрфи — все 260 юнитов, независимо от упражнений Голицынского.
    </p>
    <p v-else class="note">
      Уровень засчитывается, когда пройдено {{ percent(threshold) }} его тем и всех тем ниже.
    </p>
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
p {
  margin: 0;
}
.badge {
  background: var(--color-accent-soft);
  border-radius: 0.375rem;
  font-size: 1.25rem;
  padding: 0.125rem 0.5rem;
}
.target {
  color: var(--color-muted);
  margin-top: 0.5rem;
}
.ladder {
  list-style: none;
  margin: 0.75rem 0;
  padding: 0;
}
.rung {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  border-radius: 0.375rem;
  gap: 0.25rem 0.75rem;
  margin: 0 -0.375rem;
  padding: 0.25rem 0.375rem;
}
.rung-level {
  font-weight: 600;
  min-width: 2.5rem;
}
.bar {
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  flex: 1 1 8rem;
  height: 0.5rem;
  overflow: hidden;
  position: relative;
}
.fill {
  background: var(--color-accent);
  display: block;
  height: 100%;
}
.mark {
  border-left: 2px solid var(--color-text);
  height: 100%;
  position: absolute;
  top: 0;
}
.rung-count,
.note {
  color: var(--color-muted);
  font-size: 0.9375rem;
}
@media (hover: hover) {
  .rung:hover {
    background: var(--color-surface-muted);
  }
}
</style>
