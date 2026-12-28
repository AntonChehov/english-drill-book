import { defineStore } from "pinia";
import { computed, ref, shallowRef } from "vue";
import { demoBooks as profiles } from "../../domain/books/demo/profiles";
import type { UnreadableBook } from "../../domain/books/demo/kept";
import type { Pack } from "../../domain/packs/types";
import type { OwnBook } from "../../domain/books/own";
import { demoProgram } from "../../domain/programs";
import {
  failureMessage,
  failureOf,
  keepFailureMessage,
  keepingMessage,
  progressMessage,
} from "../demo/messages";
import { getStore, noteStorageFailure } from "../storage";
import type { LibrarySnapshot } from "../../storage/db/store";

export interface BookSummary {
  readonly id: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly units: readonly {
    readonly id: string;
    readonly title: string;
    readonly exercises: readonly string[];
  }[];
  readonly demo: boolean;
}

type Adding =
  | { readonly phase: "idle" }
  | {
      readonly phase: "reading";
      readonly message: string;
      readonly retry: boolean;
      readonly expected?: LibrarySnapshot;
    }
  | {
      readonly phase: "failed";
      readonly message: string;
      readonly packs?: readonly Pack[];
      readonly expected?: LibrarySnapshot;
    };

const demoIds = profiles.map(({ profile }) => profile.id);
const summary = (pack: Pack): BookSummary => ({
  id: pack.id,
  title: pack.title,
  titleLanguage: pack.instructionLanguage ?? pack.language,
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
  const installations = shallowRef<Readonly<Record<string, string | null>>>({});
  const storedDemoIds = shallowRef<readonly string[]>([]);
  const adding = shallowRef<Adding>({ phase: "idle" });
  const demoBooks = computed(() => books.value.filter((book) => book.demo));
  const ownBooks = computed(() => books.value.filter((book) => !book.demo));
  const program = computed(() =>
    demoBooks.value.length === demoIds.length ? demoProgram : undefined,
  );
  const demoOffered = computed(
    () =>
      status.value === "ready" &&
      storedDemoIds.value.length === 0 &&
      demoBooks.value.length === 0 &&
      !unreadable.value.some(({ id }) => demoIds.includes(id)) &&
      ownBooks.value.length === 0 &&
      !unreadable.value.some(({ id }) => !demoIds.includes(id)),
  );
  let loading: Promise<void> | undefined;
  let demoRefresh: Promise<boolean> | undefined;
  let reload = false;
  let revision = 0;
  let operation = 0;

  async function add(packs: readonly Pack[]) {
    await (await getStore()).putPacks(packs);
    revision++;
    const ids = new Set(packs.map(({ id }) => id));
    books.value = [...books.value.filter(({ id }) => !ids.has(id)), ...packs.map(summary)];
    unreadable.value = unreadable.value.filter(({ id }) => !ids.has(id));
  }

  async function addOwn(pack: Pack, selection: OwnBook<FileSystemFileHandle>) {
    if (!(await (await getStore()).putOwnPack(pack, selection))) return false;
    revision++;
    books.value = [...books.value.filter(({ id }) => id !== pack.id), summary(pack)];
    unreadable.value = unreadable.value.filter(({ id }) => id !== pack.id);
    return true;
  }

  async function addDemo(expected?: LibrarySnapshot): Promise<boolean> {
    if (adding.value.phase === "reading" || (expected === undefined && status.value !== "ready"))
      return false;
    const retry = adding.value.phase === "failed";
    expected ??= adding.value.phase === "failed" ? adding.value.expected : undefined;
    const current = ++operation;
    let packs = adding.value.phase === "failed" ? adding.value.packs : undefined;
    adding.value = {
      phase: "reading",
      message: packs === undefined ? "Загружаем демо-книги…" : keepingMessage,
      retry,
      expected,
    };
    try {
      if (packs === undefined) {
        const reader = await import("../demo/add-demo");
        packs = await reader.addDemo((progress) => {
          if (current === operation)
            adding.value = {
              phase: "reading",
              message: progressMessage(progress),
              retry,
              expected,
            };
        });
      }
      if (current !== operation) return false;
      const written = await (await getStore()).putDemoPacks(packs, expected);
      if (current !== operation) return false;
      if (!written) {
        adding.value = { phase: "idle" };
        status.value = "loading";
        if (loading !== undefined) reload = true;
        else void refresh();
        return false;
      }
      revision++;
      const ids = new Set(packs.map(({ id }) => id));
      books.value = [...books.value.filter(({ id }) => !ids.has(id)), ...packs.map(summary)];
      unreadable.value = unreadable.value.filter(({ id }) => !ids.has(id));
      storedDemoIds.value = packs.map(({ id }) => id);
      adding.value = { phase: "idle" };
      void refresh();
      return true;
    } catch (error) {
      if (current !== operation) return false;
      noteStorageFailure(error);
      adding.value =
        packs === undefined
          ? { phase: "failed", message: failureMessage(failureOf(error)), expected }
          : { phase: "failed", message: keepFailureMessage(error), packs, expected };
      return false;
    }
  }

  async function read() {
    try {
      const before = revision;
      const snapshot = await (await getStore()).getLibrarySnapshot();
      const stored = snapshot.packs;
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
        const storedDemo = stored.filter((item) => demoIds.includes(idOf(item) ?? ""));
        storedDemoIds.value = storedDemo.map((item) => idOf(item)!);
        installations.value = snapshot.installations;
        if (
          kept.kind === "stale" &&
          status.value === "loading" &&
          adding.value.phase !== "reading"
        ) {
          const expected = { packs: storedDemo, installations: snapshot.installations };
          demoRefresh = addDemo(expected);
        }
      } else {
        if (before !== revision) {
          reload = true;
          return;
        }
        books.value = [];
        unreadable.value = [];
        storedDemoIds.value = [];
        installations.value = {};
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
  async function waitForDemoRefresh() {
    await demoRefresh;
  }
  function refresh(): Promise<void> {
    status.value = "loading";
    if (loading !== undefined) reload = true;
    return load();
  }
  async function removeDemo(expected: Readonly<Record<string, string | null>>) {
    const removed = await (await getStore()).removePacks(demoIds, expected);
    if (!removed) {
      void refresh();
      return false;
    }
    ++operation;
    adding.value = { phase: "idle" };
    revision++;
    storedDemoIds.value = [];
    books.value = books.value.filter(({ id }) => !demoIds.includes(id));
    unreadable.value = unreadable.value.filter(({ id }) => !demoIds.includes(id));
    return true;
  }

  return {
    status,
    books,
    unreadable,
    readFailure,
    storedDemoIds,
    installations,
    adding,
    demoBooks,
    ownBooks,
    program,
    demoOffered,
    load,
    waitForDemoRefresh,
    refresh,
    add,
    addDemo,
    addOwn,
    removeDemo,
  };
});
