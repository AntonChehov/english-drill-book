<script setup lang="ts">
import { useLibrary } from "../library/library";

const library = useLibrary();
</script>

<template>
  <section v-if="library.status === 'failed'" class="failure card" role="alert">
    <p>Не удалось прочитать книги. Попробуйте ещё раз.</p>
    <button type="button" @click="library.refresh()">Повторить</button>
  </section>
</template>

<style scoped>
.failure {
  border-left: 4px solid var(--color-error);
  margin: 1rem 0;
  padding: 1rem;
}
.failure p {
  margin: 0 0 0.5rem;
}
</style>
