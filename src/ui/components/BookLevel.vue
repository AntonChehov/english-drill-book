<script setup lang="ts">
import { computed } from "vue";
import { editions } from "../../domain/books/own";

const props = defineProps<{ id: string }>();
const level = computed(() => editions.find((item) => item.id === props.id)?.level);
</script>

<template>
  <span v-if="level" class="book-level" :class="id">{{ level }}</span>
</template>

<style scoped>
.book-level {
  border: 1px solid currentColor;
  border-radius: 999px;
  display: inline-block;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.4;
  padding: 0.1rem 0.6rem;
}
.essential-4 {
  color: var(--color-error);
}
.english-4 {
  color: var(--color-link);
}
</style>
