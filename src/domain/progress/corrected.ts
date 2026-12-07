import { checkAnswer } from "../checking";
import type { ItemsExercise } from "../packs/types";
import { prepareKeys } from "../study/grade";
import type { Attempt } from "./attempt";
import {
  compareAttempts,
  deriveExercise,
  type EffectiveCorrection,
  type ExerciseState,
} from "./derive";

/** Replays the log against the installed exercise, regrading each corrected item. */
export function deriveCorrectedExercise(
  exercise: ItemsExercise,
  attempts: readonly Attempt[],
): ExerciseState {
  if (
    !attempts.some(
      ({ action, correction }) => action === "key-correction" && correction !== undefined,
    )
  ) {
    return deriveExercise(attempts);
  }
  const corrections: Record<string, EffectiveCorrection> = Object.create(null);
  const replayed: Attempt[] = [];
  const checks = new Map<string, Attempt>();
  let keys: ReturnType<typeof prepareKeys>;
  let preservedDoneAt: string | undefined;

  const regrade = (attempt: Attempt): Attempt => {
    if (attempt.action === "check") {
      if (keys === undefined) {
        checks.set(attempt.id, attempt);
        return attempt;
      }
      const results = { ...attempt.results };
      for (const item of exercise.items) {
        if (!Object.hasOwn(corrections, item.id) || !Object.hasOwn(attempt.answers, item.id))
          continue;
        const key = keys.get(item.id);
        if (key === undefined) continue;
        const verdict = checkAnswer(
          key,
          attempt.answers[item.id]!,
          item.choices ? { choices: item.choices } : {},
        );
        if (verdict === null) delete results[item.id];
        else results[item.id] = verdict;
      }
      const complete = exercise.items.every(
        ({ id }) => Object.hasOwn(results, id) && results[id] === "ok",
      );
      const updated = { ...attempt, results, complete };
      checks.set(attempt.id, updated);
      return updated;
    }
    if (attempt.action === "override" && keys !== undefined) {
      const check = checks.get(attempt.corrects ?? "");
      if (check !== undefined) {
        const complete = exercise.items.every(
          ({ id }) =>
            (Object.hasOwn(attempt.overridden ?? {}, id)
              ? attempt.overridden?.[id]
              : check.results[id]) === "ok",
        );
        return { ...attempt, complete };
      }
    }
    return attempt;
  };

  for (const attempt of attempts.toSorted(compareAttempts)) {
    if (attempt.action === "key-correction" && attempt.correction !== undefined) {
      const before = deriveExercise(replayed);
      if (
        before.doneAt !== undefined &&
        (preservedDoneAt === undefined ||
          compareAttempts({ at: before.doneAt, id: "" }, { at: preservedDoneAt, id: "" }) < 0)
      ) {
        preservedDoneAt = before.doneAt;
      }
      const { item, operation, answer } = attempt.correction;
      const previous = Object.hasOwn(corrections, item) ? corrections[item] : undefined;
      corrections[item] =
        operation === "replace"
          ? { replacement: answer, additions: [] }
          : { ...previous, additions: [...(previous?.additions ?? []), answer] };
      keys = prepareKeys(exercise, corrections);
      checks.clear();
      for (const [index, prior] of replayed.entries()) replayed[index] = regrade(prior);
    } else {
      replayed.push(regrade(attempt));
    }
  }
  const state = deriveExercise(replayed);
  const doneAt =
    preservedDoneAt !== undefined &&
    (state.doneAt === undefined ||
      compareAttempts({ at: preservedDoneAt, id: "" }, { at: state.doneAt, id: "" }) < 0)
      ? preservedDoneAt
      : state.doneAt;
  return {
    ...state,
    ...(doneAt === undefined ? {} : { done: true, doneAt }),
    corrections: { ...corrections },
  };
}
