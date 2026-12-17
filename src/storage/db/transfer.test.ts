import { IDBKeyRange, IDBObjectStore } from "fake-indexeddb";
import { afterEach, expect, it, vi } from "vitest";
import legacy from "../../../contracts/examples/export.valid.json";
import { newAttempt, type Attempt } from "../../domain/progress";
import { attemptOf, freshFactory, packOf, snapshot } from "./db.fixture";
import { decodeProgressExport, type ProgressExport } from "./transfer";
import { openStore } from "./store";

vi.stubGlobal("IDBKeyRange", IDBKeyRange);
afterEach(() => vi.restoreAllMocks());

const envelope = (attempts: readonly Attempt[] = []): ProgressExport => ({
  kind: "export",
  formatVersion: 1,
  exportedAt: "2026-11-13T10:00:00.000Z",
  attempts,
  days: {},
});
const pack = { ...packOf("test-pack"), license: "CC0" };
const correction = (id: number, checkId: string): Attempt => ({
  ...attemptOf(id, {}),
  action: "key-correction",
  correction: { item: "1", operation: "add", answer: "crates" },
  completionEvidence: { [checkId]: ["2"] },
  complete: false,
});

it("@req DATA-007 validates legacy files and Coach settings without accepting invalid data", async () => {
  expect(await decodeProgressExport(JSON.stringify(legacy))).toEqual(legacy);
  const data = {
    ...legacy,
    settings: {
      coachBook: "essential-4",
      coachFocus: { "english-4": "3" },
      coachExempt: { "essential-4": ["1"] },
    },
  };
  expect(await decodeProgressExport(JSON.stringify(data))).toEqual(data);
  for (const settings of [
    { coachBook: "Not a slug" },
    { coachFocus: { "essential-4": "bad id" } },
    { coachExempt: { "essential-4": ["1", "1"] } },
    { storagePersistence: "granted" },
  ]) {
    await expect(decodeProgressExport(JSON.stringify({ ...legacy, settings }))).rejects.toThrow(
      "Invalid progress export",
    );
  }
  await expect(decodeProgressExport("{")).rejects.toMatchObject({ reason: "json" });
});

it("@req DATA-007 exports only learner data in a valid consistent envelope", async () => {
  const store = await openStore({ factory: freshFactory() });
  try {
    await store.putPacks([pack]);
    const check = {
      ...attemptOf(1, { "1": "bad", "2": "ok" }),
      answers: { "1": "crates", "2": "cities" },
    };
    await store.appendAttempt(check);
    const event = newAttempt({
      id: attemptOf(2, {}).id,
      at: attemptOf(2, {}).at,
      pack,
      exercise: "1.1",
      action: "key-correction",
      answers: {},
      results: {},
      complete: false,
      correction: { item: "1", operation: "add", answer: "crates" },
    });
    await store.appendAttempt(event);
    await store.putDraft({ pack: pack.id, exercise: "1.1", answers: { "1": "draft secret" } });
    await store.putSetting("storagePersistence", "not-granted");
    await store.putSetting("coachBook", "essential-4");
    await store.putDayTicks("2026-11-13", ["reading"]);
    const exported = await store.exportProgress();
    expect(await decodeProgressExport(JSON.stringify(exported))).toEqual(exported);
    expect(exported.attempts[1]).toMatchObject({
      correction: { answer: "crates" },
      completionEvidence: { [check.id]: [] },
    });
    expect(exported.days).toEqual({ "2026-11-13": ["reading"] });
    expect(exported.settings).toEqual({ coachBook: "essential-4" });
    expect(JSON.stringify(exported)).not.toMatch(
      /draft secret|storagePersistence|packInstallations|boxes|license/,
    );
  } finally {
    store.close();
  }
});

it("@req DATA-008 merges by id, preserves correction evidence, unions days and imports settings only on request", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  try {
    await store.putPacks([pack]);
    const existing = attemptOf(1, { "1": "bad" });
    await store.appendAttempt(existing);
    await store.getExerciseState(pack.id, "1.1");
    await store.putDayTicks("2026-11-13", ["reading"]);
    await store.putSetting("theme", "dark");
    const newCheck = attemptOf(2, { "1": "ok", "2": "ok" });
    const event = correction(3, existing.id);
    const data = {
      ...envelope([
        { ...existing, answers: { "1": "conflict" } },
        newCheck,
        event,
        { ...event, correction: { ...event.correction!, answer: "later" } },
      ]),
      days: { "2026-11-13": ["reading", "writing"], "2026-11-14": ["speaking"] },
      settings: { theme: "light" as const, coachExempt: { "essential-4": ["1"] } },
    };
    expect(await store.importProgress(data, false)).toBe(true);
    expect(await store.getAttempts(pack.id, "1.1")).toEqual([existing, newCheck, event]);
    expect(await store.getDayTicks("2026-11-13")).toEqual(["reading", "writing"]);
    expect(await store.getDayTicks("2026-11-14")).toEqual(["speaking"]);
    expect(await store.getSetting("theme")).toBe("dark");
    expect((await store.getExerciseState(pack.id, "1.1")).checks[newCheck.id]).toBeDefined();
    expect(await store.importProgress(data, false)).toBe(false);
    expect(await store.importProgress(data, true)).toBe(true);
    expect(await store.getSetting("theme")).toBe("light");
    expect(await store.getSetting("coachExempt")).toEqual({ "essential-4": ["1"] });
    const before = await snapshot(factory);
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    const add = vi.spyOn(IDBObjectStore.prototype, "add");
    const remove = vi.spyOn(IDBObjectStore.prototype, "delete");
    expect(await store.importProgress(data, true)).toBe(false);
    expect(put).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(await snapshot(factory)).toEqual(before);
  } finally {
    store.close();
  }
});

it("@req DATA-008 rejects invalid records before writing and rolls back a failed transaction", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  try {
    const before = await snapshot(factory);
    const invalid = {
      ...envelope([attemptOf(1, {}), attemptOf(2, {})]),
      days: { "2026-11-13": ["reading"] },
    };
    const malformed = {
      ...invalid,
      attempts: [invalid.attempts[0], { ...invalid.attempts[1], id: "bad" }],
    };
    await expect(store.importProgress(malformed as ProgressExport, true)).rejects.toThrow(
      "Invalid progress export",
    );
    expect(await snapshot(factory)).toEqual(before);
    const put = IDBObjectStore.prototype.put;
    const fail = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "days") throw new Error("disk failure");
      return put.call(this, ...args);
    });
    await expect(store.importProgress(invalid, true)).rejects.toThrow("Storage failed");
    fail.mockRestore();
    expect(await snapshot(factory)).toEqual(before);
  } finally {
    store.close();
  }
});

it("@req DATA-008 serializes concurrent imports with writes across connections", async () => {
  const factory = freshFactory();
  const first = await openStore({ factory });
  const second = await openStore({ factory });
  try {
    await first.putPacks([pack]);
    const firstEvent = attemptOf(1, { "1": "ok" });
    const secondEvent = attemptOf(2, { "2": "ok" });
    await Promise.all([
      first.importProgress(
        { ...envelope([firstEvent]), days: { "2026-11-13": ["reading"] } },
        false,
      ),
      second.importProgress(
        { ...envelope([secondEvent]), days: { "2026-11-13": ["writing"] } },
        false,
      ),
    ]);
    expect(await first.getAttempts(pack.id, "1.1")).toEqual([firstEvent, secondEvent]);
    expect(new Set(await second.getDayTicks("2026-11-13"))).toEqual(
      new Set(["reading", "writing"]),
    );
  } finally {
    first.close();
    second.close();
  }
});

it("@req DATA-008 restores progress and Coach baseline before books are installed", async () => {
  const store = await openStore({ factory: freshFactory() });
  try {
    const check = {
      ...attemptOf(1, { "1": "bad", "2": "ok" }),
      answers: { "1": "crates", "2": "cities" },
    };
    const event = correction(2, check.id);
    await store.importProgress(
      { ...envelope([check, event]), settings: { coachExempt: { "essential-4": ["1"] } } },
      true,
    );
    expect(await store.getPacks()).toEqual([]);
    await store.getExerciseState(pack.id, "1.1");
    await store.putPacks([pack]);
    expect((await store.getExerciseState(pack.id, "1.1")).verdicts["1"]).toBe("ok");
    await store.putPacks([{ ...packOf("essential-4"), license: "CC0" }]);
    await store.putPacks([{ ...packOf("golitsynsky-9"), license: "CC0" }]);
    expect(await store.getSetting("coachExempt")).toEqual({ "essential-4": ["1"] });
    expect(await store.getAttempts(pack.id, "1.1")).toEqual([check, event]);
  } finally {
    store.close();
  }
});
