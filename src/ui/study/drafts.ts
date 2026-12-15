// The drafts of a unit: the answers typed are written to the store once typing pauses, at once
// when a field is left or the page is hidden, and again after a write failed.

import { onUnmounted, ref, type Ref } from "vue";
import type { Pack } from "../../domain/packs/types";
import { getStore, noteStorageFailure } from "../storage";
import type { ExerciseEntry } from "./unit-read";

/** Drafts are written this long after the last keystroke. */
const DRAFT_DELAY = 400;

/** The answers in the fields of `entry` are newer than its stored draft. */
export const unsaved = (entry: ExerciseEntry) => entry.stored !== entry.edits;

export function useDrafts(
  pack: Readonly<Ref<Pack | undefined>>,
  entries: Readonly<Ref<ExerciseEntry[]>>,
  installations: Readonly<Ref<Readonly<Record<string, string | null>>>>,
) {
  /** The last write of a draft failed, and no later write of it has succeeded. */
  const draftFailed = ref(false);
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const queued = new Map<string, Promise<void>>();
  /** The field edited locally since it or the window last lost focus. */
  let local = new WeakMap<ExerciseEntry, string>();
  /** The exercises whose last draft write failed. */
  const failed = new Set<string>();

  function afterWrites<T>(entry: ExerciseEntry, action: () => Promise<T>): Promise<T> {
    const id = entry.exercise.id;
    const result = (queued.get(id) ?? Promise.resolve()).then(action);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    queued.set(id, tail);
    void tail.then(() => {
      if (queued.get(id) === tail) queued.delete(id);
    });
    return result;
  }

  async function writeDraft(entry: ExerciseEntry) {
    const id = entry.exercise.id;
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (pack.value === undefined) return;
    const packId = pack.value.id;
    const answers = { ...entry.answers };
    const installation = installations.value[packId] ?? null;
    const edits = entry.edits;
    await afterWrites(entry, async () => {
      try {
        await (await getStore()).putDraft({ pack: packId, exercise: id, answers }, installation);
        entry.stored = edits;
        failed.delete(id);
        draftFailed.value = failed.size > 0;
      } catch (error) {
        noteStorageFailure(error);
        failed.add(id);
        draftFailed.value = true;
      }
    });
  }

  /** Puts `text` in a field and writes the draft once typing pauses. */
  function setAnswer(entry: ExerciseEntry, item: string, text: string) {
    local.set(entry, item);
    entry.answers[item] = text;
    entry.edits += 1;
    if (entry.exercise.type === "text" && item === "text") entry.textEdited = true;
    entry.notice = null;
    clearTimeout(timers.get(entry.exercise.id));
    timers.set(
      entry.exercise.id,
      setTimeout(() => void writeDraft(entry), DRAFT_DELAY),
    );
  }

  /** Writes a waiting draft at once: when a field loses focus or the page is hidden. */
  function flush(entry?: ExerciseEntry) {
    for (const each of entry ? [entry] : entries.value) {
      const id = each.exercise.id;
      if (timers.has(id) || (failed.has(id) && !queued.has(id))) void writeDraft(each);
    }
  }

  /** Leaving a field ends its local editing session. */
  function leave(entry: ExerciseEntry) {
    local.delete(entry);
    flush(entry);
  }

  /** Leaving the window ends local editing sessions and keeps their pending drafts. */
  function leaveWindow() {
    local = new WeakMap();
    flush();
  }

  const hasLocalInput = (entry: ExerciseEntry, item: string) => local.get(entry) === item;

  /** Writes again every draft not stored that no timer and no write is about to store. */
  function writeUnsaved() {
    for (const entry of entries.value) {
      const id = entry.exercise.id;
      if (unsaved(entry) && !timers.has(id) && !queued.has(id)) void writeDraft(entry);
    }
  }

  function checked(entry: ExerciseEntry, edits: number) {
    entry.stored = edits;
    local.delete(entry);
    entry.textEdited = false;
    failed.delete(entry.exercise.id);
    draftFailed.value = failed.size > 0;
  }

  onUnmounted(() => flush());

  return {
    draftFailed,
    setAnswer,
    flush,
    leave,
    leaveWindow,
    hasLocalInput,
    writeUnsaved,
    afterWrites,
    checked,
  };
}
