import { describe, expect, it } from "vitest";
import { deriveExercise } from "../../domain/progress";
import { attemptOf, freshFactory, packOf } from "./db.fixture";
import { openStore } from "./store";

describe("two tabs", () => {
  it("@req PLAY-006 reads the check and consumed draft as one snapshot across tabs", async () => {
    const factory = freshFactory();
    const first = await openStore({ factory });
    const second = await openStore({ factory });
    await first.putPacks([packOf("test-pack")]);
    const draft = { pack: "test-pack", exercise: "1.1", answers: { text: "Omar runs" } };
    await first.putDraft(draft);
    const check = attemptOf(1, { text: "bad" });
    const reading = second.getExerciseWork("test-pack", "1.1");
    const saving = first.appendTextAttempt(check, "Omar runs");
    expect(await reading).toEqual({ attempts: [], draft });
    await saving;
    expect(await second.getExerciseWork("test-pack", "1.1")).toEqual({
      attempts: [check],
      draft: undefined,
    });
  });

  it("@req PLAY-006 atomically consumes only the checked draft and preserves another tab's later draft on failure", async () => {
    const factory = freshFactory();
    const first = await openStore({ factory });
    const second = await openStore({ factory });
    await first.putPacks([packOf("test-pack")]);
    const draft = { pack: "test-pack", exercise: "1.1", answers: { text: "Omar runs" } };
    await first.putDraft(draft);
    const firstCheck = attemptOf(1, { text: "bad" });
    expect((await first.appendTextAttempt(firstCheck, "Omar runs")).consumed).toBe(true);
    expect(await second.getDraft("test-pack", "1.1")).toBeUndefined();

    const later = { ...draft, answers: { text: "Omar lives" } };
    await second.putDraft(later);
    const secondCheck = attemptOf(2, { text: "bad" });
    expect((await first.appendTextAttempt(secondCheck, "Omar runs")).consumed).toBe(false);
    expect(await first.getDraft("test-pack", "1.1")).toEqual(later);
    await expect(first.appendTextAttempt(secondCheck, "Omar lives")).rejects.toThrow(
      "Storage failed",
    );
    expect(await second.getDraft("test-pack", "1.1")).toEqual(later);
  });

  it("@req DATA-012 two connections appending to one exercise in turn lose nothing and read the same state", async () => {
    const factory = freshFactory();
    const first = await openStore({ factory });
    const second = await openStore({ factory });
    await first.putPacks([packOf("test-pack")]);
    const attempts = Array.from({ length: 8 }, (_, index) =>
      attemptOf(index + 1, { "1": index % 3 === 0 ? "ok" : "bad", [String(index % 4)]: "near" }),
    );

    for (const [index, attempt] of attempts.entries()) {
      await (index % 2 === 0 ? first : second).appendAttempt(attempt);
    }

    const whole = deriveExercise(attempts);
    for (const store of [first, second]) {
      expect(await store.getAttempts("test-pack", "1.1")).toEqual(attempts);
      expect(await store.getExerciseState("test-pack", "1.1")).toEqual(whole);
    }
  });

  it("@req DATA-012 two connections appending at the same time lose nothing", async () => {
    const factory = freshFactory();
    const first = await openStore({ factory });
    const second = await openStore({ factory });
    await first.putPacks([packOf("test-pack")]);
    const attempts = Array.from({ length: 10 }, (_, index) =>
      attemptOf(index + 1, { "1": index % 2 === 0 ? "ok" : "bad" }),
    );

    await Promise.all(
      attempts.map((attempt, index) => (index % 2 === 0 ? first : second).appendAttempt(attempt)),
    );

    const whole = deriveExercise(attempts);
    for (const store of [first, second]) {
      expect(await store.getAttempts("test-pack", "1.1")).toEqual(attempts);
      expect(await store.getExerciseState("test-pack", "1.1")).toEqual(whole);
    }
  });

  it("@req DATA-012 a write in one tab is announced to the other", async () => {
    const factory = freshFactory();
    const first = await openStore({ factory, channel: "test-two-tabs" });
    const second = await openStore({ factory, channel: "test-two-tabs" });
    const heard = new Promise<void>((resolve) => {
      second.onOtherTabWrite(resolve);
    });

    await first.putPacks([packOf("first")]);
    await heard;

    expect(await second.getPacks()).toEqual([packOf("first")]);
    first.close();
    second.close();
  });

  it("@req PROG-009 @req DATA-012 a tick in one tab is announced to the other", async () => {
    const factory = freshFactory();
    const first = await openStore({ factory, channel: "test-two-tabs-days" });
    const second = await openStore({ factory, channel: "test-two-tabs-days" });
    const heard = new Promise<void>((resolve) => {
      second.onOtherTabWrite(resolve);
    });

    await first.putDayTicks("2026-11-23", ["listen"]);
    await heard;

    expect(await second.getDayTicks("2026-11-23")).toEqual(["listen"]);
    first.close();
    second.close();
  });

  it("@req DATA-012 without a channel, nothing is announced", async () => {
    const store = await openStore({ factory: freshFactory() });
    const stop = store.onOtherTabWrite(() => undefined);
    expect(stop()).toBeUndefined();
  });
});
