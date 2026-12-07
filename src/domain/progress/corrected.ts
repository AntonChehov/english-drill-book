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

/** Replays against the installed exercise; `pendingId` has not yet been graded by storage. */
export function deriveCorrectedExercise(
  exercise: ItemsExercise,
  attempts: readonly Attempt[],
  pendingId?: string,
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
  const completed = new Set<string>();
  const ungraded = new Map<string, Set<string>>();

  const regrade = (attempt: Attempt): Attempt => {
    if (attempt.action === "check") {
      if (attempt.id !== pendingId && attempt.complete) completed.add(attempt.id);
      if (keys === undefined) {
        checks.set(attempt.id, attempt);
        return attempt;
      }
      const results = { ...attempt.results };
      const missing = new Set<string>();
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
        if (verdict === null) {
          missing.add(item.id);
          results[item.id] = "bad";
        } else results[item.id] = verdict;
      }
      ungraded.set(attempt.id, missing);
      const complete =
        completed.has(attempt.id) ||
        exercise.items.every(({ id }) => Object.hasOwn(results, id) && results[id] === "ok");
      const updated = { ...attempt, results, complete };
      checks.set(attempt.id, updated);
      return updated;
    }
    if (attempt.action === "override" && keys !== undefined) {
      const check = checks.get(attempt.corrects ?? "");
      if (check !== undefined) {
        if (attempt.id !== pendingId && attempt.complete) completed.add(check.id);
        const noManualWrong = !Object.values(attempt.overridden ?? {}).includes("bad");
        const complete =
          (completed.has(check.id) && noManualWrong) ||
          exercise.items.every(
            ({ id }) =>
              (Object.hasOwn(attempt.overridden ?? {}, id)
                ? attempt.overridden?.[id]
                : check.results[id]) === "ok",
          );
        return { ...attempt, complete };
      }
    }
    if (
      attempt.action === "override" &&
      attempt.id !== pendingId &&
      attempt.complete &&
      attempt.corrects !== undefined
    ) {
      completed.add(attempt.corrects);
    }
    return attempt;
  };

  for (const attempt of attempts.toSorted(compareAttempts)) {
    if (attempt.action === "key-correction" && attempt.correction !== undefined) {
      const before = deriveExercise(replayed);
      for (const [id, check] of Object.entries(before.checks))
        if (check.complete) completed.add(id);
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
  const items = { ...state.items };
  const verdicts = { ...state.verdicts };
  for (const [item, latest] of Object.entries(items)) {
    if (!ungraded.get(latest.check)?.has(item)) continue;
    items[item] = { ...latest, result: null };
    if (!Object.hasOwn(state.overridden, item)) delete verdicts[item];
  }
  return { ...state, items, verdicts, corrections: { ...corrections } };
}
