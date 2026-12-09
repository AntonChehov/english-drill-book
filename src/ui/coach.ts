import { computed, onMounted, onUnmounted, ref } from "vue";
import { coachBooks, coachDrills, coachTopics } from "../domain/programs/coach";
import { isDone } from "./demo/program";
import { useLibrary } from "./library/library";
import { getStore, noteStorageFailure, onStoredDataChange } from "./storage";

export function useCoach() {
  const library = useLibrary();
  const selected = ref<string>();
  const focus = ref<Readonly<Record<string, string>>>({});
  const exemptions = ref<Readonly<Record<string, readonly string[]>>>({});
  const books = computed(() =>
    coachBooks.flatMap((id) => library.books.filter((book) => book.id === id)),
  );
  const book = computed(
    () => books.value.find(({ id }) => id === selected.value) ?? books.value[0],
  );
  const rows = computed(() =>
    book.value === undefined
      ? []
      : coachTopics(
          book.value,
          library.books.find(({ id }) => id === coachDrills),
          isDone,
          exemptions.value[book.value.id] ?? [],
        ),
  );
  const today = computed(
    () =>
      rows.value.find(
        (row) => row.topic.id === focus.value[book.value?.id ?? ""] && !row.progress.passed,
      ) ?? rows.value.find((row) => !row.progress.passed),
  );
  async function read() {
    try {
      const store = await getStore();
      const [choice, savedFocus, exempt] = await Promise.all([
        store.getSetting("coachBook"),
        store.getSetting("coachFocus"),
        store.getSetting("coachExempt"),
      ]);
      selected.value = choice;
      focus.value = savedFocus ?? {};
      exemptions.value = exempt ?? {};
    } catch (error) {
      noteStorageFailure(error);
    }
  }
  async function select(id: string) {
    await (await getStore()).putSetting("coachBook", id);
    selected.value = id;
  }
  async function choose(id: string) {
    if (book.value === undefined) return;
    const pack = book.value.id;
    await (await getStore()).putCoachFocus(pack, id, library.installations[pack]);
    focus.value = { ...focus.value, [pack]: id };
  }
  let stop: (() => void) | undefined;
  onMounted(() => {
    void read();
    stop = onStoredDataChange(() => void read());
  });
  onUnmounted(() => stop?.());
  return { books, book, rows, today, select, choose };
}
