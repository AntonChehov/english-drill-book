// Grading an exercise on screen.

import { checkAnswer, compileKey, readings, type Key, type Verdict } from "../checking";
import type { ItemsExercise } from "../packs/types";
import type { EffectiveCorrection } from "../progress/derive";

/** Answers as typed: item id → text. */
export type Answers = Readonly<Record<string, string>>;

/** The prepared key of every item of an exercise, by item id. */
export type Keys = ReadonlyMap<string, Key>;

/**
 * The keys of every item, prepared once when the unit opens. `undefined` when some key cannot be
 * prepared, which a validated pack never has: the exercise is then shown as an open one.
 */
export function prepareKeys(
  exercise: ItemsExercise,
  corrections: Readonly<Record<string, EffectiveCorrection>> = {},
): Keys | undefined {
  const keys = new Map<string, Key>();
  for (const item of exercise.items) {
    const correction = Object.hasOwn(corrections, item.id) ? corrections[item.id] : undefined;
    const compiled = compileKey(correction?.replacement === undefined ? item.accept : []);
    if (!compiled.ok) return undefined;
    if (correction === undefined) {
      keys.set(item.id, compiled.key);
      continue;
    }
    const literals = [
      ...(correction.replacement === undefined ? [] : [correction.replacement]),
      ...correction.additions,
    ];
    const texts = new Map(
      [...compiled.key.readings].map(([text, words]) => [text, new Set(words)]),
    );
    const index = new Map(
      [...compiled.key.byWordsAndLength].map(([words, lengths]) => [
        words,
        new Map([...lengths].map(([length, values]) => [length, [...values]])),
      ]),
    );
    for (const literal of literals) {
      for (const { text, words } of readings(literal)) {
        const counts = texts.get(text) ?? new Set<number>();
        if (counts.has(words)) continue;
        counts.add(words);
        texts.set(text, counts);
        const lengths = index.get(words) ?? new Map<number, string[]>();
        const values = lengths.get(text.length) ?? [];
        values.push(text);
        lengths.set(text.length, values);
        index.set(words, lengths);
      }
    }
    keys.set(item.id, { readings: texts, byWordsAndLength: index, acceptsBlank: texts.has("") });
  }
  return keys;
}

export interface Grading {
  /** Item id → verdict, for every item that was not blank (or whose key accepts a blank). */
  readonly results: Readonly<Record<string, Verdict>>;
  /** Every item of the exercise is `ok`. */
  readonly complete: boolean;
}

/** Grades every item of `exercise` that has an answer; a blank item gets no verdict. */
export function gradeExercise(exercise: ItemsExercise, keys: Keys, answers: Answers): Grading {
  const results: Record<string, Verdict> = {};
  for (const item of exercise.items) {
    const key = keys.get(item.id);
    if (key === undefined) continue;
    const answer = Object.hasOwn(answers, item.id) ? answers[item.id]! : "";
    const verdict = checkAnswer(key, answer, item.choices ? { choices: item.choices } : {});
    if (verdict !== null) results[item.id] = verdict;
  }
  const complete = exercise.items.every((item) => results[item.id] === "ok");
  return { results, complete };
}
