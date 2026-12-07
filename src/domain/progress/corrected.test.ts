import Ajv2020 from "ajv/dist/2020";
import { describe, expect, it } from "vitest";
import schema from "../../../contracts/export.schema.json";
import oldExport from "../../../contracts/examples/export.valid.json";
import { checkAnswer } from "../checking";
import type { ItemsExercise } from "../packs/types";
import { checkAttempt, overrideAttempt, prepareKeys, viewOfExercise } from "../study";
import { contextOf } from "../study/study.fixture";
import { AttemptError, newAttempt } from "./attempt";
import { deriveCorrectedExercise, replayCorrectedExercise } from "./corrected";

const exercise: ItemsExercise = {
  id: "9.1",
  type: "items",
  task: "Fill the gaps.",
  items: [
    { id: "1", accept: ["blue"] },
    { id: "2", accept: ["green"] },
  ],
};
const context = (n: number) => contextOf(n, exercise.id);
const check = (n: number, a: string, b = "green") =>
  checkAttempt(context(n), exercise, prepareKeys(exercise)!, { "1": a, "2": b });
const correction = (n: number, operation: "add" | "replace", answer: string, item = "1") =>
  newAttempt({
    ...context(n),
    action: "key-correction",
    answers: {},
    results: {},
    complete: false,
    correction: { item, operation, answer },
  });

describe("@req PLAY-022 key corrections", () => {
  it("keeps old exports valid and validates correction events without extracted keys", () => {
    const validate = new Ajv2020({ strict: true, strictRequired: false }).compile(schema);
    expect(validate(oldExport)).toBe(true);
    const event = correction(2, "replace", "my [literal] / answer");
    expect(validate({ ...oldExport, attempts: [event] })).toBe(true);
    expect(
      validate({
        ...oldExport,
        attempts: [{ ...event, completionEvidence: { [check(1, "blue").id]: ["1"] } }],
      }),
    ).toBe(true);
    expect(
      validate({ ...oldExport, attempts: [{ ...event, completionEvidence: { bad: ["1"] } }] }),
    ).toBe(false);
    expect(event).toMatchObject({
      answers: {},
      results: {},
      correction: { item: "1", operation: "replace", answer: "my [literal] / answer" },
    });
    expect(() =>
      newAttempt({
        ...context(3),
        action: "key-correction",
        answers: {},
        results: {},
        complete: false,
      }),
    ).toThrow(new AttemptError("correction"));
    expect(() => correction(3, "replace", "a".repeat(1001))).toThrow(
      new AttemptError("correction"),
    );
    expect(validate({ ...oldExport, attempts: [{ ...event, correction: undefined }] })).toBe(false);
  });

  it("adds and replaces literal text, regrades prior checks and shows the effective key", () => {
    const first = check(1, "my [red] / blue");
    const add = correction(2, "add", "my [red] / blue");
    const added = deriveCorrectedExercise(exercise, [add, first]);
    expect(added.verdicts).toEqual({ "1": "ok", "2": "ok" });
    expect(added.done).toBe(true);
    let key = prepareKeys(exercise, added.corrections)!.get("1")!;
    expect(checkAnswer(key, "blue")).toBe("ok");
    expect(checkAnswer(key, "my [red] / blue")).toBe("ok");
    expect(checkAnswer(key, "my red")).not.toBe("ok");
    const replace = correction(3, "replace", "yellow (dark)");
    const replaced = deriveCorrectedExercise(exercise, [first, add, replace]);
    key = prepareKeys(exercise, replaced.corrections)!.get("1")!;
    expect(checkAnswer(key, "yellow (dark)")).toBe("ok");
    expect(checkAnswer(key, "blue")).not.toBe("ok");
    expect(replaced.done).toBe(true);
    expect(replaced.verdicts["1"]).toBe("bad");
    const revealed = { ...replaced, revealed: ["1"] };
    const view = viewOfExercise(exercise, revealed, first.answers, [first, add, replace]);
    expect(view.kind === "items" && view.rows[0]?.key).toBe("yellow (dark)");
  });

  it("preserves manual verdicts; undo exposes the regraded result and other items stay isolated", () => {
    const first = check(1, "red", "wrong");
    const manual = overrideAttempt(context(2), exercise, [first], "1", "bad")!;
    const fixed = correction(3, "add", "red");
    const beforeUndo = deriveCorrectedExercise(exercise, [first, manual, fixed]);
    expect(beforeUndo.verdicts).toEqual({ "1": "bad", "2": "bad" });
    expect(beforeUndo.overridden).toEqual({ "1": "bad" });
    const undo = overrideAttempt(context(4), exercise, [first, manual, fixed], "1", null)!;
    const afterUndo = deriveCorrectedExercise(exercise, [first, manual, fixed, undo]);
    expect(afterUndo.verdicts).toEqual({ "1": "ok", "2": "bad" });
    expect(afterUndo.overridden).toEqual({});
  });

  it("regrades checks from stale tabs after a correction and never saves their stale completion", () => {
    const original = check(1, "wrong");
    const fixed = correction(2, "replace", "yellow");
    const stale = check(3, "blue");
    expect(stale.complete).toBe(true);
    const state = deriveCorrectedExercise(exercise, [stale, fixed, original], stale.id);
    expect(state.verdicts["1"]).toBe("bad");
    expect(state.done).toBe(false);
  });

  it("preserves a completed check through correction but allows a manual wrong and its undo", () => {
    const first = check(1, "blue");
    const added = correction(2, "add", "blue");
    const manual = overrideAttempt(context(3), exercise, [first, added], "2", "bad")!;
    const undo = overrideAttempt(context(4), exercise, [first, added, manual], "2", null)!;
    expect(deriveCorrectedExercise(exercise, [first, added]).done).toBe(true);
    expect(deriveCorrectedExercise(exercise, [first, added, manual]).done).toBe(false);
    expect(deriveCorrectedExercise(exercise, [first, added, manual, undo]).done).toBe(true);
  });

  it("withdraws completion earned only by a manual correct whether undo precedes correction or follows it", () => {
    const first = check(1, "wrong");
    const manual = overrideAttempt(context(2), exercise, [first], "1", "ok")!;
    const fixed = correction(4, "add", "green", "2");
    const undoFirst = overrideAttempt(context(3), exercise, [first, manual], "1", null)!;
    expect(deriveCorrectedExercise(exercise, [first, manual, undoFirst, fixed]).done).toBe(false);
    const undoAfter = overrideAttempt(context(5), exercise, [first, manual, fixed], "1", null)!;
    expect(deriveCorrectedExercise(exercise, [first, manual, fixed]).done).toBe(true);
    expect(deriveCorrectedExercise(exercise, [first, manual, fixed, undoAfter]).done).toBe(false);
  });

  it("withdraws a manual correct recorded after the corrected key made its original result wrong", () => {
    const first = check(1, "blue", "red");
    const replace = correction(2, "replace", "yellow");
    const add = correction(3, "add", "red", "2");
    const manual = {
      ...overrideAttempt(context(4), exercise, [first, replace, add], "1", "ok")!,
      complete: true,
    };
    const undo = {
      ...overrideAttempt(context(5), exercise, [first, replace, add, manual], "1", null)!,
      complete: false,
    };
    expect(deriveCorrectedExercise(exercise, [first, replace, add, manual]).done).toBe(true);
    expect(deriveCorrectedExercise(exercise, [first, replace, add, manual, undo]).done).toBe(false);
  });

  it("does not promote protected manual completion into independent evidence", () => {
    const first = check(1, "wrong");
    const manual = overrideAttempt(context(2), exercise, [first], "1", "ok")!;
    const events = [first, manual];
    for (const event of [
      correction(3, "replace", "yellow", "2"),
      correction(4, "add", "wrong"),
      correction(5, "replace", "purple"),
    ]) {
      const { evidence } = replayCorrectedExercise(exercise, [...events, event], event.id);
      expect(evidence[first.id]).toEqual(["1"]);
      events.push({ ...event, completionEvidence: evidence });
    }
    const undo = overrideAttempt(context(6), exercise, events, "1", null)!;
    events.push(undo);
    const state = deriveCorrectedExercise(exercise, JSON.parse(JSON.stringify(events)));
    expect(state.verdicts).toEqual({ "1": "bad", "2": "bad" });
    expect(state.done).toBe(false);
  });

  it("keeps a manual verdict and undo when a formerly accepted blank has no verdict", () => {
    const blankable: ItemsExercise = {
      ...exercise,
      items: [{ id: "1", accept: ["(blue)"] }, exercise.items[1]!],
    };
    const first = checkAttempt(context(1), blankable, prepareKeys(blankable)!, { "2": "green" });
    const manual = overrideAttempt(context(2), blankable, [first], "1", "bad")!;
    const fixed = correction(3, "replace", "yellow");
    const attempts = [first, manual, fixed];
    const state = deriveCorrectedExercise(blankable, attempts);
    const view = viewOfExercise(blankable, state, first.answers, attempts);
    expect(view.kind === "items" && view.rows[0]).toMatchObject({
      verdict: "bad",
      byHand: true,
      change: "undo",
    });
    const undo = overrideAttempt(context(4), blankable, attempts, "1", null)!;
    const after = deriveCorrectedExercise(blankable, [...attempts, undo]);
    const undone = viewOfExercise(blankable, after, first.answers, [...attempts, undo]);
    expect(undone.kind === "items" && undone.rows[0]).toMatchObject({
      verdict: null,
      byHand: false,
      change: null,
    });
  });
});
