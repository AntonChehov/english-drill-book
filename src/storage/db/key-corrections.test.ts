import { IDBKeyRange, IDBObjectStore } from "fake-indexeddb";
import { expect, it, vi } from "vitest";
import { newAttempt } from "../../domain/progress";
import { attemptOf, fixtures, freshFactory, loadFixture, packOf, snapshot } from "./db.fixture";
import { MIGRATIONS } from "./schema";
import { openStore } from "./store";

vi.stubGlobal("IDBKeyRange", IDBKeyRange);

const testPack = { ...packOf("test-pack"), license: "CC0-1.0" };

const check = (id: number, answer: string, result: "ok" | "bad", pack = "test-pack") => ({
  ...attemptOf(id, { "1": result, "2": "ok" }, pack),
  answers: { "1": answer, "2": "cities" },
});

const correction = (
  id: number,
  operation: "add" | "replace",
  answer: string,
  pack = "test-pack",
) => {
  const { id: eventId, at, packVersion, exercise } = attemptOf(id, {}, pack);
  return newAttempt({
    id: eventId,
    at,
    pack: { id: pack, version: packVersion },
    exercise,
    action: "key-correction",
    correction: { item: "1", operation, answer },
    answers: {},
    results: {},
    complete: false,
  });
};

it("@req PLAY-022 a correction regrades an existing log, notifies another tab and persists after reopen", async () => {
  const factory = freshFactory();
  await loadFixture(
    factory,
    fixtures.find(({ version }) => version === 3)!,
  );
  const notifyUpgrade = vi.fn<() => void>();
  const oldTab = await openStore({
    factory,
    migrations: MIGRATIONS.slice(0, 4),
    onVersionChange: notifyUpgrade,
  });
  const channel = crypto.randomUUID();
  const writer = await openStore({ factory, channel });
  const reader = await openStore({ factory, channel });
  try {
    const pack = "fixture-plurals";
    expect(notifyUpgrade).toHaveBeenCalledOnce();
    await expect(oldTab.getAttempts(pack, "1.1")).rejects.toMatchObject({ kind: "newer-version" });
    const previous = await reader.getAttempts(pack, "1.1");
    const earlier = check(1, "crates", "bad", pack);
    await reader.appendAttempt(earlier);
    const heard = new Promise<void>((resolve) => {
      reader.onOtherTabWrite(resolve);
    });
    const added = correction(2, "add", "crates", pack);
    const state = await writer.appendAttempt(added);
    await heard;

    expect(state).toMatchObject({ done: true, verdicts: { "1": "ok", "2": "ok" } });
    expect(await reader.getExerciseStates(pack, ["1.1"])).toEqual([state]);
    const persisted = await reader.getAttempts(pack, "1.1");
    expect(persisted.slice(0, -1)).toEqual([...previous, earlier]);
    expect(persisted.at(-1)).toMatchObject({ ...added, completionEvidence: { [earlier.id]: [] } });
    writer.close();
    reader.close();
    const reopened = await openStore({ factory });
    try {
      expect(await reopened.getExerciseState(pack, "1.1")).toEqual(state);
    } finally {
      reopened.close();
    }
  } finally {
    oldTab.close();
    reader.close();
    writer.close();
  }
});

it("@req PLAY-022 a rebuild invalidates the cached verdict but keeps the added variant by item ID", async () => {
  const store = await openStore({ factory: freshFactory() });
  const pack = testPack;
  const [unit] = pack.units;
  const exercise = unit!.exercises[0]!;
  if (exercise.type !== "items") throw new Error("Expected an items exercise");
  try {
    await store.putPacks([pack]);
    await store.appendAttempt(check(1, "crates", "bad"));
    await store.appendAttempt(correction(2, "add", "crates"));
    await store.appendAttempt(check(3, "boxes", "ok"));

    await store.putPacks([
      {
        ...pack,
        units: [
          {
            ...unit!,
            exercises: [
              {
                ...exercise,
                items: [{ ...exercise.items[0]!, accept: ["cases"] }, exercise.items[1]!],
              },
            ],
          },
        ],
      },
    ]);
    expect(await store.getExerciseState(pack.id, exercise.id)).toMatchObject({
      done: true,
      verdicts: { "1": "bad", "2": "ok" },
      corrections: { "1": { additions: ["crates"] } },
    });
    expect(await store.appendAttempt(check(4, "crates", "bad"))).toMatchObject({
      done: true,
      verdicts: { "1": "ok", "2": "ok" },
    });
  } finally {
    store.close();
  }
});

it("@req PLAY-022 failure to keep the new projection rolls back the correction and permits retry", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  await store.putPacks([testPack]);
  const original = await store.appendAttempt(check(1, "crates", "bad"));
  const before = await snapshot(factory);
  const edited = correction(2, "replace", "crates");
  const put = IDBObjectStore.prototype.put;
  const fail = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
    this: IDBObjectStore,
    ...args: Parameters<IDBObjectStore["put"]>
  ) {
    if (this.name === "derived") throw new Error("Refused cache write");
    return put.call(this, ...args);
  });
  try {
    await expect(store.appendAttempt(edited)).rejects.toThrow("Storage failed");
    expect(await snapshot(factory)).toEqual(before);
    expect(await store.getExerciseState("test-pack", "1.1")).toEqual(original);
  } finally {
    fail.mockRestore();
  }
  expect(await store.appendAttempt(edited)).toMatchObject({ done: true });
  store.close();
});

it("@req PLAY-022 a correction for a missing item is refused without appending it", async () => {
  const store = await openStore({ factory: freshFactory() });
  try {
    await store.putPacks([testPack]);
    const attempt = correction(1, "add", "crates");
    await expect(
      store.appendAttempt({
        ...attempt,
        correction: { item: "removed", operation: "add", answer: "crates" },
      }),
    ).rejects.toThrow("Storage failed");
    expect(await store.getAttempts(testPack.id, attempt.exercise)).toEqual([]);
  } finally {
    store.close();
  }
});

it("@req PLAY-022 a completion earned after a correction survives a rebuild and cache eviction", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  const [unit] = testPack.units;
  const exercise = unit!.exercises[0]!;
  if (exercise.type !== "items") throw new Error("Expected items");
  try {
    await store.putPacks([testPack]);
    const incomplete = {
      ...check(1, "crates", "bad"),
      answers: { "1": "crates", "2": "wrong" },
      results: { "1": "bad" as const, "2": "bad" as const },
      complete: false,
    };
    await store.appendAttempt(incomplete);
    expect((await store.appendAttempt(correction(2, "add", "crates"))).done).toBe(false);
    expect((await store.appendAttempt(check(3, "boxes", "ok"))).done).toBe(true);
    await store.putPacks([
      {
        ...testPack,
        units: [
          {
            ...unit!,
            exercises: [
              {
                ...exercise,
                items: [{ ...exercise.items[0]!, accept: ["cases"] }, exercise.items[1]!],
              },
            ],
          },
        ],
      },
    ]);
    expect(await store.getExerciseState(testPack.id, exercise.id)).toMatchObject({
      done: true,
      verdicts: { "1": "bad", "2": "ok" },
    });
    expect((await store.getExerciseStates(testPack.id, [exercise.id]))[0]?.done).toBe(true);
    expect((await store.getAttempts(testPack.id, exercise.id))[2]?.complete).toBe(true);
  } finally {
    store.close();
  }
});

it("@req PLAY-022 a stale tab cannot persist completion against an outdated key", async () => {
  const store = await openStore({ factory: freshFactory() });
  try {
    await store.putPacks([testPack]);
    await store.appendAttempt(check(1, "wrong", "bad"));
    await store.appendAttempt(correction(2, "replace", "cases"));
    expect((await store.appendAttempt(check(3, "boxes", "ok"))).done).toBe(false);
    expect((await store.getAttempts(testPack.id, "1.1"))[2]?.complete).toBe(false);
  } finally {
    store.close();
  }
});

it("@req PLAY-022 a manual wrong withdraws a protected completion and undo restores it after reopen", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  try {
    await store.putPacks([testPack]);
    const original = check(1, "boxes", "ok");
    await store.appendAttempt(original);
    await store.appendAttempt(correction(2, "add", "boxes"));
    const context = attemptOf(3, {});
    const manual = newAttempt({
      ...context,
      pack: { id: context.pack, version: context.packVersion },
      action: "override",
      answers: {},
      results: {},
      overridden: { "2": "bad" },
      corrects: original.id,
      complete: false,
    });
    expect((await store.appendAttempt(manual)).done).toBe(false);
    expect((await store.getExerciseStates(testPack.id, ["1.1"]))[0]?.done).toBe(false);
    const undoneContext = attemptOf(4, {});
    const undo = newAttempt({
      ...undoneContext,
      pack: { id: undoneContext.pack, version: undoneContext.packVersion },
      action: "override",
      answers: {},
      results: {},
      overridden: {},
      corrects: original.id,
      complete: true,
    });
    expect((await store.appendAttempt(undo)).done).toBe(true);
    store.close();
    const reopened = await openStore({ factory });
    try {
      expect((await reopened.getExerciseState(testPack.id, "1.1")).done).toBe(true);
    } finally {
      reopened.close();
    }
  } finally {
    store.close();
  }
});

it("@req PLAY-022 failure to normalize a stale check rolls back both log and projection", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  try {
    await store.putPacks([testPack]);
    await store.appendAttempt(check(1, "wrong", "bad"));
    await store.appendAttempt(correction(2, "replace", "cases"));
    const before = await snapshot(factory);
    const put = IDBObjectStore.prototype.put;
    const fail = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "attempts") throw new Error("Refused normalized check");
      return put.call(this, ...args);
    });
    try {
      await expect(store.appendAttempt(check(3, "boxes", "ok"))).rejects.toThrow("Storage failed");
    } finally {
      fail.mockRestore();
    }
    expect(await snapshot(factory)).toEqual(before);
    expect((await store.appendAttempt(check(3, "boxes", "ok"))).done).toBe(false);
  } finally {
    store.close();
  }
});

it("@req PLAY-022 correction-earned completion survives a rebuild and reopening", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  const [unit] = testPack.units;
  const exercise = unit!.exercises[0]!;
  if (exercise.type !== "items") throw new Error("Expected items");
  const first = {
    ...check(1, "crates", "bad"),
    answers: { "1": "crates", "2": "wrong" },
    results: { "1": "bad" as const, "2": "bad" as const },
    complete: false,
  };
  const second = {
    ...check(3, "boxes", "ok"),
    answers: { "1": "boxes", "2": "red" },
    results: { "1": "ok" as const, "2": "bad" as const },
    complete: false,
  };
  const secondFix = correction(4, "add", "red");
  try {
    await store.putPacks([testPack]);
    await store.appendAttempt(first);
    await store.appendAttempt(correction(2, "add", "crates"));
    await store.appendAttempt(second);
    const before = await store.appendAttempt({
      ...secondFix,
      correction: { ...secondFix.correction!, item: "2" },
    });
    expect(before).toMatchObject({ done: true, doneAt: second.at });
    const log = await store.getAttempts(testPack.id, exercise.id);
    expect(log[3]?.completionEvidence).toEqual({ [second.id]: [] });
    await store.putPacks([
      {
        ...testPack,
        units: [
          {
            ...unit!,
            exercises: [
              {
                ...exercise,
                items: [{ ...exercise.items[0]!, accept: ["cases"] }, exercise.items[1]!],
              },
            ],
          },
        ],
      },
    ]);
    expect(await store.getExerciseState(testPack.id, exercise.id)).toMatchObject({
      done: true,
      doneAt: second.at,
      verdicts: { "1": "bad", "2": "ok" },
    });
    store.close();
    const reopened = await openStore({ factory });
    try {
      expect(await reopened.getExerciseState(testPack.id, exercise.id)).toMatchObject({
        done: true,
        doneAt: second.at,
      });
      expect(await reopened.getAttempts(testPack.id, exercise.id)).toEqual(log);
    } finally {
      reopened.close();
    }
  } finally {
    store.close();
  }
});

it("@req PLAY-022 correction evidence is calculated in storage and rolls back with its event", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  try {
    await store.putPacks([testPack]);
    const first = check(1, "crates", "bad");
    await store.appendAttempt(first);
    const edited = {
      ...correction(2, "add", "crates"),
      completionEvidence: { [first.id]: ["fake"] },
    };
    const before = await snapshot(factory);
    const put = IDBObjectStore.prototype.put;
    const fail = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "attempts") throw new Error("Refused evidence");
      return put.call(this, ...args);
    });
    try {
      await expect(store.appendAttempt(edited)).rejects.toThrow("Storage failed");
    } finally {
      fail.mockRestore();
    }
    expect(await snapshot(factory)).toEqual(before);
    await store.appendAttempt(edited);
    expect((await store.getAttempts(testPack.id, "1.1"))[1]?.completionEvidence).toEqual({
      [first.id]: [],
    });
  } finally {
    store.close();
  }
});

it("@req PLAY-022 undo withdraws manual completion after successive corrections and rebuild", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  const first = check(1, "wrong", "bad");
  const override = (n: number, byHand: boolean) => {
    const context = attemptOf(n, {});
    return newAttempt({
      ...context,
      pack: { id: context.pack, version: context.packVersion },
      action: "override",
      answers: {},
      results: {},
      overridden: byHand ? { "1": "ok" } : {},
      corrects: first.id,
      complete: byHand,
    });
  };
  const secondKey = correction(3, "replace", "yellow");
  try {
    await store.putPacks([testPack]);
    await store.appendAttempt(first);
    expect((await store.appendAttempt(override(2, true))).done).toBe(true);
    await store.appendAttempt({
      ...secondKey,
      correction: { ...secondKey.correction!, item: "2" },
    });
    await store.appendAttempt(correction(4, "add", "wrong"));
    await store.appendAttempt(correction(5, "replace", "purple"));
    const persisted = await store.getAttempts(testPack.id, "1.1");
    for (const event of persisted.slice(2))
      expect(event.completionEvidence?.[first.id]).toEqual(["1"]);
    const result = await store.appendAttempt(override(6, false));
    expect(result).toMatchObject({ done: false, verdicts: { "1": "bad", "2": "bad" } });
    const serialized = JSON.stringify(await store.getAttempts(testPack.id, "1.1"));
    await store.putPacks([testPack]);
    expect(await store.getExerciseState(testPack.id, "1.1")).toMatchObject(result);
    store.close();
    const reopened = await openStore({ factory });
    try {
      expect(JSON.stringify(await reopened.getAttempts(testPack.id, "1.1"))).toEqual(serialized);
      expect(await reopened.getExerciseState(testPack.id, "1.1")).toMatchObject(result);
    } finally {
      reopened.close();
    }
  } finally {
    store.close();
  }
});
