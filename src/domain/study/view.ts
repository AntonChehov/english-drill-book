// What Study shows of an exercise: pure, so the components only show it.

import { alignText, type TextResult, type Verdict } from "../checking";
import type { Exercise, ItemsExercise } from "../packs/types";
import type { Attempt, ExerciseState } from "../progress";
import { latestCheck, TEXT } from "./attempts";
import type { Answers } from "./grade";

/** The state an exercise names. */
export type ExerciseStatus = "untouched" | "in-progress" | "done";

/** A change by hand the learner may make to a row. */
export type RowChange =
  /** Count a wrong or almost answer as correct. */
  | "count"
  /** Count an accepted answer as wrong. */
  | "uncount"
  /** Undo the change by hand. */
  | "undo";

export interface RowView {
  readonly id: string;
  readonly prompt?: string;
  readonly choices?: readonly string[];
  /** The verdict shown: only while the field holds exactly the answer that was judged. */
  readonly verdict: Verdict | null;
  /** The verdict shown was set by hand. */
  readonly byHand: boolean;
  /** The key, its accepted patterns joined by "или", once revealed. */
  readonly key: string | null;
  /** The change by hand the row offers, if any. */
  readonly change: RowChange | null;
}

export interface ItemsView {
  readonly kind: "items";
  readonly status: ExerciseStatus;
  /** "верно X из Y": the rows shown as correct, once the exercise has been checked. */
  readonly score: { readonly ok: number; readonly total: number } | null;
  readonly rows: readonly RowView[];
}

/** An open exercise, or an exercise whose key cannot be read. */
export interface FreeView {
  readonly kind: "free";
  readonly status: ExerciseStatus;
  /** The sample or model the pack provides, if any. */
  readonly sample: string | null;
  /** The sample was asked for. */
  readonly sampleShown: boolean;
  readonly done: boolean;
}

interface TextView extends Omit<FreeView, "kind"> {
  readonly kind: "text";
  readonly result: { readonly verdict: Verdict; readonly words: TextResult["words"] | null } | null;
}

export type ExerciseView = ItemsView | FreeView | TextView;

/** The answer each item's latest verdict judged: from the check that judged it. */
export function judgedAnswers(
  state: ExerciseState,
  attempts: readonly Attempt[],
): Record<string, string> {
  const byId = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const judged: Record<string, string> = {};
  for (const [item, { check }] of Object.entries(state.items)) {
    const answers = byId.get(check)?.answers;
    if (answers !== undefined && Object.hasOwn(answers, item)) judged[item] = answers[item]!;
  }
  return judged;
}

/**
 * What the fields of an exercise hold when its unit opens: the answers of its latest verdicts,
 * replaced by the draft where there is one.
 */
export function initialAnswers(
  state: ExerciseState,
  attempts: readonly Attempt[],
  draft: Answers | undefined,
): Record<string, string> {
  return { ...judgedAnswers(state, attempts), ...draft };
}

const answerOf = (answers: Answers, item: string) =>
  Object.hasOwn(answers, item) ? answers[item]! : "";

/** Whether the current text still has the verdict of its latest check. */
export function hasCurrentTextResult(
  state: ExerciseState,
  attempts: readonly Attempt[],
  answers: Answers,
  textEdited: boolean,
): boolean {
  const check = state.items[TEXT]?.check;
  if (textEdited || check === undefined) return false;
  const judged = attempts.find((attempt) => attempt.id === check)?.answers;
  return (
    judged !== undefined && Object.hasOwn(judged, TEXT) && judged[TEXT] === answerOf(answers, TEXT)
  );
}

function statusOf(
  state: ExerciseState,
  attempts: readonly Attempt[],
  answers: Answers,
): ExerciseStatus {
  if (state.done) return "done";
  const typed = Object.values(answers).some((text) => text.trim() !== "");
  return typed || attempts.length > 0 ? "in-progress" : "untouched";
}

function itemsView(
  exercise: ItemsExercise,
  state: ExerciseState,
  answers: Answers,
  attempts: readonly Attempt[],
): ItemsView {
  const judged = judgedAnswers(state, attempts);
  const latest = latestCheck(attempts)?.id;
  const revealed = new Set(state.revealed);
  const rows = exercise.items.map((item): RowView => {
    const shown = Object.hasOwn(judged, item.id) && judged[item.id] === answerOf(answers, item.id);
    const verdict = shown ? (state.verdicts[item.id] ?? null) : null;
    const byHand = shown && Object.hasOwn(state.overridden, item.id);
    const ofLatest = shown && state.items[item.id]?.check === latest;
    const change: RowChange | null =
      !ofLatest || verdict === null
        ? null
        : byHand
          ? "undo"
          : verdict === "ok"
            ? "uncount"
            : "count";
    const correction = Object.hasOwn(state.corrections ?? {}, item.id)
      ? state.corrections?.[item.id]
      : undefined;
    const accepted = [
      ...(correction?.replacement === undefined ? item.accept : [correction.replacement]),
      ...(correction?.additions ?? []),
    ];
    return {
      id: item.id,
      ...(item.prompt !== undefined && { prompt: item.prompt }),
      ...(item.choices !== undefined && { choices: item.choices }),
      verdict,
      byHand,
      key: revealed.has(item.id) ? accepted.join(" или ") : null,
      change,
    };
  });
  const checked = Object.keys(state.checks).length > 0;
  return {
    kind: "items",
    status: statusOf(state, attempts, answers),
    score: checked
      ? { ok: rows.filter((row) => row.verdict === "ok").length, total: rows.length }
      : null,
    rows,
  };
}

function sampleOf(exercise: Exercise): string | null {
  if (exercise.type === "text") return exercise.model;
  if (exercise.type === "open") return exercise.sample ?? null;
  return null;
}

/** What the exercise shows; unreadable item keys fall back to open writing. */
export function viewOfExercise(
  exercise: Exercise,
  state: ExerciseState,
  answers: Answers,
  attempts: readonly Attempt[],
  open = false,
  textEdited = false,
  textAlignment = alignText,
  packVersion?: string,
): ExerciseView {
  if (exercise.type === "items" && !open) return itemsView(exercise, state, answers, attempts);
  if (exercise.type === "text") {
    const answer = answerOf(answers, TEXT);
    const verdict = state.items[TEXT]?.result;
    const check = attempts.find((attempt) => attempt.id === state.items[TEXT]?.check);
    const current = verdict && hasCurrentTextResult(state, attempts, answers, textEdited);
    const aligned =
      current && check?.packVersion === packVersion ? textAlignment(exercise.model, answer) : null;
    const result = current
      ? aligned?.verdict === verdict
        ? aligned
        : { verdict, words: null }
      : null;
    return {
      kind: "text",
      status: statusOf(state, attempts, answers),
      sample: exercise.model,
      sampleShown: state.revealed.includes(TEXT),
      done: state.done,
      result,
    };
  }
  return {
    kind: "free",
    status: statusOf(state, attempts, answers),
    sample: sampleOf(exercise),
    sampleShown: state.revealed.includes(TEXT),
    done: state.done,
  };
}
