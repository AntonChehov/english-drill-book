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

const requirements = (check: Attempt, overridden: Readonly<Record<string, string>>) =>
  Object.keys(overridden).filter(
    (item) => overridden[item] === "ok" && check.results[item] !== "ok",
  );

const allCorrect = (
  exercise: ItemsExercise,
  check: Attempt,
  overridden: Readonly<Record<string, string>>,
) =>
  exercise.items.every(
    ({ id }) => (Object.hasOwn(overridden, id) ? overridden[id] : check.results[id]) === "ok",
  );

/** Replays against the installed exercise; `pendingId` has not yet been graded by storage. */
export function replayCorrectedExercise(
  exercise: ItemsExercise,
  attempts: readonly Attempt[],
  pendingId?: string,
): { state: ExerciseState; evidence: Record<string, string[]> } {
  if (
    !attempts.some(
      ({ action, correction }) => action === "key-correction" && correction !== undefined,
    )
  ) {
    return { state: deriveExercise(attempts), evidence: {} };
  }
  const corrections: Record<string, EffectiveCorrection> = Object.create(null);
  const replayed: Attempt[] = [];
  const checks = new Map<string, Attempt>();
  let keys: ReturnType<typeof prepareKeys>;
  const completed = new Map<string, string[][]>();
  const originals = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const afterCorrection = new Set<string>();
  let corrected = false;
  for (const attempt of attempts.toSorted(compareAttempts)) {
    if (attempt.action === "key-correction") corrected = true;
    else if (corrected && attempt.action === "override") afterCorrection.add(attempt.id);
  }
  const remember = (id: string, required: string[]) => {
    const groups = completed.get(id) ?? [];
    if (!groups.some((group) => JSON.stringify(group) === JSON.stringify(required)))
      groups.push(required);
    completed.set(id, groups);
  };
  const qualifies = (id: string, overridden: Readonly<Record<string, string>>) =>
    !Object.values(overridden).includes("bad") &&
    (completed.get(id) ?? []).some((required) =>
      required.every((item) => overridden[item] === "ok"),
    );
  const ungraded = new Map<string, Set<string>>();

  const regrade = (attempt: Attempt): Attempt => {
    if (attempt.action === "check") {
      if (attempt.id !== pendingId && originals.get(attempt.id)?.complete) remember(attempt.id, []);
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
        qualifies(attempt.id, {}) ||
        exercise.items.every(({ id }) => Object.hasOwn(results, id) && results[id] === "ok");
      const updated = { ...attempt, results, complete };
      checks.set(attempt.id, updated);
      return updated;
    }
    if (attempt.action === "override" && keys !== undefined) {
      const check = checks.get(attempt.corrects ?? "");
      if (check !== undefined) {
        if (attempt.id !== pendingId && originals.get(attempt.id)?.complete) {
          const originalCheck = originals.get(check.id) ?? check;
          const overridden = attempt.overridden ?? {};
          const required = afterCorrection.has(attempt.id)
            ? Object.keys(overridden).filter((item) => overridden[item] === "ok")
            : requirements(originalCheck, overridden);
          remember(check.id, required);
        }
        const complete =
          qualifies(check.id, attempt.overridden ?? {}) ||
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
      const check = originals.get(attempt.corrects);
      if (check !== undefined) remember(check.id, requirements(check, attempt.overridden ?? {}));
    }
    return attempt;
  };

  for (const attempt of attempts.toSorted(compareAttempts)) {
    if (attempt.action === "key-correction" && attempt.correction !== undefined) {
      const before = deriveExercise(replayed);
      for (const [id, check] of Object.entries(before.checks))
        if (check.complete) {
          const current = checks.get(id) ?? originals.get(id);
          if (current !== undefined && allCorrect(exercise, current, check.overridden))
            remember(id, requirements(current, check.overridden));
        }
      for (const [id, required] of Object.entries(attempt.completionEvidence ?? {}))
        remember(id, [...required]);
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
  const evidence: Record<string, string[]> = {};
  for (const [id, stateCheck] of Object.entries(state.checks)) {
    if (!stateCheck.complete) continue;
    const check = checks.get(id);
    if (check === undefined) continue;
    const previous = (completed.get(id) ?? []).find((group) =>
      group.every((item) => stateCheck.overridden[item] === "ok"),
    );
    if (allCorrect(exercise, check, stateCheck.overridden)) {
      const current = requirements(check, stateCheck.overridden);
      evidence[id] =
        previous !== undefined && previous.length < current.length ? previous : current;
    } else if (previous !== undefined) {
      evidence[id] = previous;
    }
  }
  const items = { ...state.items };
  const verdicts = { ...state.verdicts };
  for (const [item, latest] of Object.entries(items)) {
    if (!ungraded.get(latest.check)?.has(item)) continue;
    items[item] = { ...latest, result: null };
    if (!Object.hasOwn(state.overridden, item)) delete verdicts[item];
  }
  return { state: { ...state, items, verdicts, corrections: { ...corrections } }, evidence };
}

export function deriveCorrectedExercise(
  exercise: ItemsExercise,
  attempts: readonly Attempt[],
  pendingId?: string,
): ExerciseState {
  return replayCorrectedExercise(exercise, attempts, pendingId).state;
}
