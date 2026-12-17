// Checking, revealing, changing a verdict and marking done: each appends an attempt to the log of
// the exercise, and its result is shown and announced only once the store has kept it.

import { nextTick, ref, type Ref } from "vue";
import { alignText, type TextResult } from "../../domain/checking";
import type { Pack } from "../../domain/packs/types";
import {
  compareAttempts,
  MAX_ANSWER_CHARACTERS,
  newAttempt,
  type Attempt,
  type ExerciseState,
} from "../../domain/progress";
import {
  checkAttempt,
  checkTextAttempt,
  hasCurrentTextResult,
  markDoneAttempt,
  overrideAttempt,
  prepareKeys,
  notEarlierThan,
  revealAttempt,
  TEXT,
  viewOfExercise,
  type AttemptContext,
  type ExerciseView,
  type RowChange,
} from "../../domain/study";
import { requestPersistence } from "../persistence";
import { getStore, noteStorageFailure } from "../storage";
import { newId, now } from "./ids";
import {
  changedMessage,
  checkedMessage,
  markedDoneMessage,
  notKeptMessage,
  nothingToCheck,
  revealedMessage,
  sampleMessage,
  type KeptAction,
} from "./messages";
import type { ExerciseEntry } from "./unit-read";

const textResults = new WeakMap<
  ExerciseEntry,
  { model: string; answer: string; result: TextResult }
>();

/** What the domain shows of `entry`. */
export function viewOf(entry: ExerciseEntry, packVersion: string): ExerciseView {
  return viewOfExercise(
    entry.exercise,
    entry.state,
    entry.answers,
    entry.attempts,
    entry.keys === undefined,
    entry.textEdited,
    (model, answer) => {
      const cached = textResults.get(entry);
      if (cached?.model === model && cached.answer === answer) return cached.result;
      const result = alignText(model, answer);
      textResults.set(entry, { model, answer, result });
      return result;
    },
    packVersion,
  );
}

function attemptAnswers(entry: ExerciseEntry) {
  if (entry.exercise.type !== "text" || (entry.answers[TEXT]?.length ?? 0) <= MAX_ANSWER_CHARACTERS)
    return { ...entry.answers };
  const answers = { ...entry.answers };
  delete answers[TEXT];
  return answers;
}

/**
 * The actions on the exercises of `pack`. `done` is told the state each kept attempt gives; `flush`
 * writes a waiting draft before an attempt that takes the typed answers.
 */
export function useAttempts(
  pack: Readonly<Ref<Pack | undefined>>,
  done: Map<string, boolean>,
  flush: (entry: ExerciseEntry) => void,
  afterWrites: <T>(entry: ExerciseEntry, action: () => Promise<T>) => Promise<T>,
  checked: (entry: ExerciseEntry, edits: number) => void,
  installations: Readonly<Ref<Readonly<Record<string, string | null>>>>,
) {
  /** What the polite live region says. */
  const announcement = ref("");

  /** Says `message` through the polite live region, again even if it is the same. */
  async function announce(message: string, current: () => boolean = () => true) {
    announcement.value = "";
    await nextTick();
    if (current()) announcement.value = message;
  }

  function contextOf(entry: ExerciseEntry): AttemptContext {
    const { id, version } = pack.value!;
    return { id: newId(), at: now(), pack: { id, version }, exercise: entry.exercise.id };
  }

  /**
   * Appends the attempt `build` makes and shows its result only once it is kept; if it is not,
   * the exercise says so and offers to repeat.
   */
  async function keep(
    entry: ExerciseEntry,
    action: KeptAction,
    build: () => Attempt | undefined,
    said: (state: ExerciseState) => string,
    localFailure?: (message: string) => void,
    textCheck?: { answer: string; edits: number },
  ): Promise<boolean> {
    if (entry.busy) return false;
    entry.busy = true;
    entry.notice = null;
    let built: Attempt | undefined;
    try {
      built = build();
      if (built === undefined) return false;
      const attempt = built;
      let state: ExerciseState;
      let keptAttempt = attempt;
      if (textCheck === undefined) {
        state = await (
          await getStore()
        ).appendAttempt(attempt, installations.value[attempt.pack] ?? null);
      } else {
        const saved = await afterWrites(entry, async () =>
          (await getStore()).appendTextAttempt(
            attempt,
            entry.edits === textCheck.edits ? textCheck.answer : null,
            installations.value[attempt.pack] ?? null,
          ),
        );
        state = saved.state;
        keptAttempt = saved.attempt;
        if (saved.consumed && entry.edits === textCheck.edits) checked(entry, textCheck.edits);
        else entry.textEdited = true;
      }
      if (action === "check") requestPersistence();
      entry.failure = null;
      entry.attempts = [...entry.attempts, keptAttempt];
      entry.state = state;
      done.set(entry.exercise.id, state.done);
      void announce(
        said(state),
        () =>
          textCheck === undefined ||
          (entry.state.items[TEXT]?.check === keptAttempt.id &&
            hasCurrentTextResult(entry.state, entry.attempts, entry.answers, entry.textEdited)),
      );
      return true;
    } catch (error) {
      noteStorageFailure(error);
      const message = notKeptMessage(action, error);
      if (localFailure) localFailure(message);
      else
        entry.failure = {
          message,
          retry: () =>
            void keep(
              entry,
              action,
              textCheck && built ? () => built : build,
              said,
              undefined,
              textCheck,
            ),
        };
      return false;
    } finally {
      entry.busy = false;
    }
  }

  function check(entry: ExerciseEntry) {
    const { exercise } = entry;
    if (exercise.type === "open" || entry.busy) return;
    flush(entry);
    if (Object.values(entry.answers).every((text) => text.trim() === "")) {
      entry.notice = nothingToCheck;
      void announce(nothingToCheck);
      return;
    }
    if (exercise.type === "text") {
      const answer = entry.answers[TEXT] ?? "";
      if (answer.length > MAX_ANSWER_CHARACTERS) {
        entry.notice = "Текст слишком длинный: не более 10 000 символов.";
        void announce(entry.notice);
        return;
      }
      const edits = entry.edits;
      void keep(
        entry,
        "check",
        () => checkTextAttempt(contextOf(entry), exercise, answer),
        (state) =>
          `Упражнение ${exercise.id}: ${state.verdicts[TEXT] === "ok" ? "верно" : "неверно"}${state.done ? ". Упражнение сделано" : ""}`,
        undefined,
        { answer, edits },
      );
      return;
    }
    if (entry.keys === undefined) return;
    const keys =
      entry.state.corrections === undefined
        ? entry.keys
        : prepareKeys(exercise, entry.state.corrections);
    if (keys === undefined) return;
    void keep(
      entry,
      "check",
      () => checkAttempt(contextOf(entry), exercise, keys, { ...entry.answers }),
      (state) => {
        const view = viewOf(entry, pack.value!.version);
        const score = view.kind === "items" ? view.score : null;
        return checkedMessage(exercise.id, score?.ok ?? 0, score?.total ?? 0, state.done);
      },
    );
  }

  function reveal(entry: ExerciseEntry, item: string) {
    if (entry.exercise.type === "text") flush(entry);
    void keep(
      entry,
      item === TEXT ? "sample" : "reveal",
      () => revealAttempt(contextOf(entry), item, attemptAnswers(entry)),
      () => (item === TEXT ? sampleMessage(entry.exercise.id) : revealedMessage(item)),
    );
  }

  function change(entry: ExerciseEntry, item: string, how: RowChange) {
    const { exercise } = entry;
    if (exercise.type !== "items") return;
    const verdict = how === "count" ? "ok" : how === "uncount" ? "bad" : null;
    void keep(
      entry,
      "change",
      () => overrideAttempt(contextOf(entry), exercise, entry.attempts, item, verdict),
      () => changedMessage(item, how),
    );
  }

  function correctKey(
    entry: ExerciseEntry,
    item: string,
    operation: "add" | "replace",
    answer: string,
    finished?: (error: string | null) => void,
  ) {
    const latest = entry.attempts.toSorted(compareAttempts).at(-1);
    let failure = "";
    void keep(
      entry,
      "key-correction",
      () => {
        const context = contextOf(entry);
        return newAttempt({
          ...context,
          at: latest === undefined ? context.at : notEarlierThan(context.at, latest.at),
          action: "key-correction",
          answers: {},
          results: {},
          complete: false,
          correction: { item, operation, answer },
        });
      },
      () => `Пункт ${item}: ключ исправлен`,
      finished
        ? (message) => {
            failure = message;
          }
        : undefined,
    ).then((saved) => finished?.(saved ? null : failure));
  }

  function markDone(entry: ExerciseEntry) {
    flush(entry);
    void keep(
      entry,
      "mark-done",
      () => markDoneAttempt(contextOf(entry), attemptAnswers(entry)),
      () => markedDoneMessage(entry.exercise.id),
    );
  }

  return { announcement, check, reveal, change, correctKey, markDone };
}
