import { afterEach, expect, it, vi } from "vitest";
import { IDBKeyRange } from "fake-indexeddb";
import { newAttempt } from "../../domain/progress";
import { attemptOf, freshFactory, packOf } from "./db.fixture";
import { openStore } from "./store";
const validPack = (id: string) => ({ ...packOf(id), license: "CC0" });
afterEach(() => vi.unstubAllGlobals());

it("@req PROG-016 snapshots only work committed before the first import, across connections and rebuild", async () => {
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
  const factory = freshFactory();
  const first = await openStore({ factory });
  const second = await openStore({ factory });
  await first.putPacks([validPack("essential-4"), validPack("english-4")]);
  await first.appendAttempt(attemptOf(1, { "1": "ok", "2": "ok" }, "essential-4"));
  await second.putPacks([packOf("golitsynsky-9")]);
  await first.appendAttempt(attemptOf(2, { "1": "ok", "2": "ok" }, "english-4"));
  expect(await first.getSetting("coachExempt")).toEqual({ "essential-4": ["1"], "english-4": [] });
  await first.putPacks([packOf("golitsynsky-9")]);
  expect(await second.getSetting("coachExempt")).toEqual({ "essential-4": ["1"], "english-4": [] });
  first.close();
  second.close();
});

it("@req PROG-016 manual credit before import is exempt only while the lead remains done", async () => {
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
  const store = await openStore({ factory: freshFactory() });
  const pack = validPack("essential-4");
  await store.putPacks([pack]);
  const first = {
    ...attemptOf(1, { "1": "bad", "2": "ok" }, pack.id),
    answers: { "1": "wrong", "2": "cities" },
  };
  await store.appendAttempt(first);
  const override = (n: number, on: boolean) => {
    const event = attemptOf(n, {}, pack.id);
    return newAttempt({
      ...event,
      pack: { id: event.pack, version: event.packVersion },
      action: "override",
      answers: {},
      results: {},
      overridden: on ? { "1": "ok" } : {},
      corrects: first.id,
      complete: on,
    });
  };
  await store.appendAttempt(override(2, true));
  await store.putPacks([validPack("golitsynsky-9")]);
  expect((await store.getSetting("coachExempt"))?.[pack.id]).toEqual(["1"]);
  for (const [n, answer] of [
    [3, "yellow"],
    [4, "purple"],
  ] as const) {
    const event = attemptOf(n, {}, pack.id);
    await store.appendAttempt(
      newAttempt({
        ...event,
        pack: { id: event.pack, version: event.packVersion },
        action: "key-correction",
        correction: { item: "1", operation: "replace", answer },
        answers: {},
        results: {},
        complete: false,
      }),
    );
  }
  await store.appendAttempt(override(5, false));
  expect((await store.getExerciseState(pack.id, "1.1")).done).toBe(false);
  await store.putPacks([pack]);
  expect((await store.getExerciseState(pack.id, "1.1")).done).toBe(false);
  expect((await store.getSetting("coachExempt"))?.[pack.id]).toEqual(["1"]);
  store.close();
});

it("@req PROG-008 refuses focus after the selected edition was removed", async () => {
  const store = await openStore({ factory: freshFactory() });
  await expect(store.putCoachFocus("essential-4", "1")).rejects.toThrow("Storage failed");
  expect(await store.getSetting("coachFocus")).toBeUndefined();
  store.close();
});
it("@req PROG-008 @req PROG-013 keeps separate focuses and selection across connections", async () => {
  const factory = freshFactory();
  const first = await openStore({ factory });
  const second = await openStore({ factory });
  await first.putPacks([packOf("essential-4"), packOf("english-4")]);
  await first.putCoachFocus("essential-4", "2");
  await second.putCoachFocus("english-4", "3");
  await first.putSetting("coachBook", "english-4");
  expect(await second.getSetting("coachBook")).toBe("english-4");
  expect(await second.getSetting("coachFocus")).toEqual({ "essential-4": "2", "english-4": "3" });
  first.close();
  second.close();
  const reopened = await openStore({ factory });
  expect(await reopened.getSetting("coachBook")).toBe("english-4");
  expect(await reopened.getSetting("coachFocus")).toEqual({ "essential-4": "2", "english-4": "3" });
  reopened.close();
});
