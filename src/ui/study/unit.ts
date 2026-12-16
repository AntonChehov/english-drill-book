// The state of Study: `useUnit` opens the unit the address names, holds its exercises and
// exposes the views of the domain and the actions that append attempts. Components show what it
// gives and call its actions; none of them reaches the store.

import { computed, onMounted, reactive, ref, shallowRef, watch } from "vue";
import type { Pack, Unit } from "../../domain/packs/types";
import { demoBooks } from "../../domain/books/demo/profiles";
import { useLibrary } from "../library/library";
import { getStore, noteStorageFailure } from "../storage";
import { useAttempts, viewOf } from "./attempts";
import { useDrafts } from "./drafts";
import { useReread, type EditedField } from "./reread";
import { openUnit, unitLinks, type ExerciseEntry, type TopicOfUnit } from "./unit-read";

export type { ExerciseEntry, TopicOfUnit, UnitLink } from "./unit-read";

export type UnitPhase =
  | "loading"
  | "ready"
  | "not-found"
  /** The address is a unit of a demo book, and the demo is not added in this browser. */
  | "demo-missing"
  | "failed";

/** Adding the demo from Study: what is being done, or why it failed. */
export type DemoAdding =
  | { readonly phase: "idle" }
  | { readonly phase: "adding"; readonly message: string }
  | { readonly phase: "failed"; readonly message: string };

/**
 * The state of the unit `unitId` of the pack `packId`. `editing` tells which field is being typed
 * in, so that reading the unit again keeps its text.
 */
export function useUnit(
  packId: string,
  unitId: string,
  { editing }: { readonly editing: () => EditedField | undefined },
) {
  const library = useLibrary();
  const phase = ref<UnitPhase>("loading");
  const pack = shallowRef<Pack>();
  const installations = shallowRef<Readonly<Record<string, string | null>>>({});
  const unit = shallowRef<Unit>();
  const topic = shallowRef<TopicOfUnit>();
  const entries = ref<ExerciseEntry[]>([]);
  /** Exercise id → done, for every exercise of the pack (the unit list counts them). */
  const done = reactive(new Map<string, boolean>());
  const adding = shallowRef<DemoAdding>({ phase: "idle" });
  /** The demo book the address names, if it names one. */
  const demoBook = demoBooks.find((book) => book.profile.id === packId);

  const {
    draftFailed,
    setAnswer,
    flush,
    leave,
    leaveWindow,
    hasLocalInput,
    writeUnsaved,
    afterWrites,
    checked,
  } = useDrafts(pack, entries, installations);
  const { announcement, check, reveal, change, correctKey, markDone } = useAttempts(
    pack,
    done,
    flush,
    afterWrites,
    checked,
    installations,
  );
  useReread({
    shown: () =>
      phase.value === "ready" && pack.value !== undefined && unit.value !== undefined
        ? {
            pack: pack.value,
            unit: unit.value,
            installation: installations.value[pack.value.id] ?? null,
          }
        : undefined,
    entries,
    done,
    editing,
    hasLocalInput,
    setAnswer,
    writeUnsaved,
    replacePack: (updatedPack, updatedUnit) => {
      pack.value = updatedPack;
      unit.value = updatedUnit;
    },
    missing: () => {
      phase.value = "not-found";
      pack.value = undefined;
    },
  });

  const unitIndex = computed(() =>
    pack.value && unit.value ? pack.value.units.indexOf(unit.value) : -1,
  );
  const units = computed(() => unitLinks(pack.value, (id) => done.get(id) === true));
  const progress = computed(() => units.value[unitIndex.value]?.progress);
  const previous = computed(() => pack.value?.units[unitIndex.value - 1]?.id);
  const next = computed(() =>
    unitIndex.value < 0 ? undefined : pack.value?.units[unitIndex.value + 1]?.id,
  );

  async function load() {
    phase.value = "loading";
    try {
      await library.load();
      if (library.status === "failed") {
        phase.value = "failed";
        return;
      }
      if (demoBook !== undefined) await library.waitForDemoRefresh();
      const opened = await openUnit(await getStore(), packId, unitId);
      if ("missing" in opened) {
        phase.value =
          opened.missing === "pack" && demoBook !== undefined && library.demoOffered
            ? "demo-missing"
            : "not-found";
        return;
      }
      installations.value = opened.installations;
      pack.value = opened.pack;
      unit.value = opened.unit;
      topic.value = opened.topic;
      for (const [id, state] of opened.states) done.set(id, state.done);
      entries.value = opened.entries;
      phase.value = "ready";
    } catch (error) {
      noteStorageFailure(error);
      phase.value = "failed";
    }
  }

  /**
   * Adds the demo books, as the start screen does, and opens the unit the address names: a copied
   * address of a demo unit leads to it in a browser where the demo was never added.
   */
  async function addDemoAndOpen() {
    if (adding.value.phase === "adding") return;
    adding.value = { phase: "adding", message: "Загружаем демо-книги…" };
    const added = await library.addDemo();
    if (added) {
      adding.value = { phase: "idle" };
      await load();
    } else if (library.adding.phase === "failed") {
      adding.value = { phase: "failed", message: library.adding.message };
    } else {
      adding.value = { phase: "idle" };
    }
  }
  watch(
    () => library.adding,
    (value) => {
      if (value.phase === "reading" && adding.value.phase === "adding")
        adding.value = { phase: "adding", message: value.message };
    },
  );
  watch(
    () => library.books,
    (books) => {
      if (phase.value === "ready" && !books.some((book) => book.id === packId)) {
        phase.value = "not-found";
        pack.value = undefined;
      }
    },
  );

  let waitingOffer = false;
  watch(
    () => [library.status, library.demoOffered] as const,
    ([status, offered]) => {
      if (phase.value === "demo-missing" && status === "loading") {
        waitingOffer = true;
        phase.value = "loading";
      } else if (waitingOffer && status !== "loading") {
        waitingOffer = false;
        phase.value = status === "failed" ? "failed" : offered ? "demo-missing" : "not-found";
      } else if (phase.value === "demo-missing" && status === "ready" && !offered) {
        phase.value = "not-found";
      }
    },
  );

  onMounted(() => void load());

  return {
    phase,
    pack,
    installations,
    unit,
    topic,
    entries,
    units,
    progress,
    previous,
    next,
    draftFailed,
    announcement,
    adding,
    demoTitle: demoBook?.profile.title,
    leave,
    leaveWindow,
    addDemoAndOpen,
    viewOf: (entry: ExerciseEntry) => viewOf(entry, pack.value!.version),
    load,
    setAnswer,
    flush,
    check,
    reveal,
    change,
    correctKey,
    markDone,
  };
}
