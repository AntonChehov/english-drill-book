import { defineStore } from "pinia";
import { computed, ref, shallowRef } from "vue";
import { demoBooks as profiles } from "../../domain/books/demo/profiles";
import type { UnreadableBook } from "../../domain/books/demo/kept";
import type { Pack } from "../../domain/packs/types";
import { demoProgram } from "../../domain/programs";
import {
  failureMessage,
  failureOf,
  keepFailureMessage,
  keepingMessage,
  progressMessage,
} from "../demo/messages";
import { getStore, noteStorageFailure } from "../storage";

export interface BookSummary {
  readonly id: string;
  readonly title: string;
  readonly units: readonly {
    readonly id: string;
    readonly title: string;
    readonly exercises: readonly string[];
  }[];
  readonly demo: boolean;
}

type Adding =
  | { readonly phase: "idle" }
  | { readonly phase: "reading"; readonly message: string; readonly retry: boolean }
  | { readonly phase: "failed"; readonly message: string; readonly packs?: readonly Pack[] };

const demoIds = profiles.map(({ profile }) => profile.id);
const summary = (pack: Pack): BookSummary => ({
  id: pack.id,
  title: pack.title,
  units: pack.units.map((unit) => ({
    id: unit.id,
    title: unit.title,
    exercises: unit.exercises.map(({ id }) => id),
  })),
  demo: demoIds.includes(pack.id),
});
const idOf = (value: unknown) =>
  typeof value === "object" && value !== null && "id" in value && typeof value.id === "string"
    ? value.id
    : undefined;

export const useLibrary = defineStore("library", () => {
  const status = ref<"loading" | "ready" | "failed">("loading");
  const books = shallowRef<readonly BookSummary[]>([]);
  const unreadable = shallowRef<readonly UnreadableBook[]>([]);
  const readFailure = shallowRef<unknown>();
  const adding = shallowRef<Adding>({ phase: "idle" });
  const demoBooks = computed(() => books.value.filter((book) => book.demo));
  const ownBooks = computed(() => books.value.filter((book) => !book.demo));
  const program = computed(() =>
    demoBooks.value.length === demoIds.length ? demoProgram : undefined,
  );
  const demoOffered = computed(
    () =>
      demoBooks.value.length === 0 &&
      !unreadable.value.some(({ id }) => demoIds.includes(id)) &&
      ownBooks.value.length === 0 &&
      !unreadable.value.some(({ id }) => !demoIds.includes(id)),
  );
  let loading: Promise<void> | undefined;
  let reload = false;
  let revision = 0;

  async function add(packs: readonly Pack[]) {
    await (await getStore()).putPacks(packs);
    revision++;
    const ids = new Set(packs.map(({ id }) => id));
    books.value = [...books.value.filter(({ id }) => !ids.has(id)), ...packs.map(summary)];
    unreadable.value = unreadable.value.filter(({ id }) => !ids.has(id));
  }

  async function addDemo(): Promise<boolean> {
    if (adding.value.phase === "reading") return false;
    const retry = adding.value.phase === "failed";
    let packs = adding.value.phase === "failed" ? adding.value.packs : undefined;
    adding.value = {
      phase: "reading",
      message: packs === undefined ? "Загружаем демо-книги…" : keepingMessage,
      retry,
    };
    try {
      if (packs === undefined) {
        const reader = await import("../demo/add-demo");
        packs = await reader.addDemo((progress) => {
          adding.value = { phase: "reading", message: progressMessage(progress), retry };
        });
      }
      await add(packs);
      adding.value = { phase: "idle" };
      return true;
    } catch (error) {
      noteStorageFailure(error);
      adding.value =
        packs === undefined
          ? { phase: "failed", message: failureMessage(failureOf(error)) }
          : { phase: "failed", message: keepFailureMessage(error), packs };
      return false;
    }
  }

  async function read() {
    try {
      const before = revision;
      const stored = await (await getStore()).getPacks();
      const own = stored.filter((item) => !demoIds.includes(idOf(item) ?? ""));
      const nextBooks: BookSummary[] = [];
      const nextUnreadable: UnreadableBook[] = [];
      if (stored.length > 0) {
        const [{ keptDemo }, { validatePack }] = await Promise.all([
          import("../../domain/books/demo/kept"),
          import("../../domain/packs/validate"),
        ]);
        const kept = keptDemo(stored);
        if (kept.kind === "kept") nextBooks.push(...kept.packs.map(summary));
        if (kept.kind === "stale") {
          nextBooks.push(...kept.readable.map(summary));
          nextUnreadable.push(...kept.unreadable);
        }
        for (const item of own) {
          const result = validatePack(item);
          if (result.ok) nextBooks.push(summary(result.pack));
          else {
            const id = idOf(item);
            if (id !== undefined) nextUnreadable.push({ id, title: id });
          }
        }
        if (before !== revision) {
          reload = true;
          return;
        }
        books.value = nextBooks;
        unreadable.value = nextUnreadable;
        if (kept.kind === "stale" && status.value === "loading") await addDemo();
      } else {
        if (before !== revision) {
          reload = true;
          return;
        }
        books.value = [];
        unreadable.value = [];
      }
      readFailure.value = undefined;
      status.value = "ready";
    } catch (error) {
      noteStorageFailure(error);
      readFailure.value = error;
      status.value = "failed";
    }
  }
  function load(): Promise<void> {
    if (loading !== undefined) return loading;
    loading = (async () => {
      do {
        reload = false;
        await read();
      } while (reload);
    })().finally(() => {
      loading = undefined;
    });
    return loading;
  }
  function refresh(): Promise<void> {
    if (loading !== undefined) reload = true;
    return load();
  }
  async function removeDemo() {
    await (await getStore()).removePacks(demoIds);
    revision++;
    books.value = books.value.filter(({ id }) => !demoIds.includes(id));
    unreadable.value = unreadable.value.filter(({ id }) => !demoIds.includes(id));
  }
  return {
    status,
    books,
    unreadable,
    readFailure,
    adding,
    demoBooks,
    ownBooks,
    program,
    demoOffered,
    load,
    refresh,
    add,
    addDemo,
    removeDemo,
  };
});
