import { IDBKeyRange } from "fake-indexeddb";
import { expect, it, vi } from "vitest";
import type { Attempt } from "../../domain/progress";
import { attemptOf, freshFactory, packOf } from "./db.fixture";
import { openStore } from "./store";
import { decodeProgressExport, type ProgressExport } from "./transfer";

vi.stubGlobal("IDBKeyRange", IDBKeyRange);

const file = (attempts: Attempt[]): ProgressExport => ({
  kind: "export",
  formatVersion: 1,
  exportedAt: "2026-11-13T10:00:00.000Z",
  attempts,
  days: {},
});

it("@req DATA-007 validates Unicode answer length in code points", async () => {
  const symbol = "\u{1f600}";
  const event: Attempt = {
    ...attemptOf(1, {}),
    action: "key-correction",
    correction: { item: "1", operation: "add", answer: symbol.repeat(1000) },
    complete: false,
  };
  await expect(decodeProgressExport(JSON.stringify(file([event])))).resolves.toBeDefined();
  const tooLong = { ...event, correction: { ...event.correction!, answer: symbol.repeat(1001) } };
  await expect(decodeProgressExport(JSON.stringify(file([tooLong])))).rejects.toThrow(
    "Invalid progress export",
  );
});

it("@req DATA-008 keeps existing correction evidence when a new attempt arrives", async () => {
  const store = await openStore({ factory: freshFactory() });
  try {
    const check = attemptOf(1, { "1": "bad" });
    const correction: Attempt = {
      ...attemptOf(2, {}),
      action: "key-correction",
      correction: { item: "1", operation: "add", answer: "crates" },
      completionEvidence: { [check.id]: ["2"] },
      complete: false,
    };
    await store.importProgress(file([check, correction]), false);
    const later = attemptOf(3, { "1": "ok" });
    await store.importProgress(file([{ ...correction, completionEvidence: {} }, later]), false);
    expect(await store.getAttempts("test-pack", "1.1")).toEqual([check, correction, later]);
  } finally {
    store.close();
  }
});

it("@req DATA-008 @req PROG-009 preserves imported ticks across concurrent checklist edits", async () => {
  const factory = freshFactory();
  const importer = await openStore({ factory });
  const editor = await openStore({ factory });
  const day = "2026-11-13";
  try {
    await editor.putDayTicks(day, ["listen"]);
    const imported = { ...file([]), days: { [day]: ["read"] } };
    const [changed, ticks] = await Promise.all([
      importer.importProgress(imported, false),
      editor.setDayTick(day, "words", true),
    ]);
    expect(changed).toBe(true);
    expect(ticks).toContain("words");
    expect(new Set(await editor.getDayTicks(day))).toEqual(new Set(["listen", "read", "words"]));

    // The edit is queued from an older view after the import has committed.
    const remaining = await editor.setDayTick(day, "listen", false);
    expect(new Set(remaining)).toEqual(new Set(["words", "read"]));
    expect(await importer.getDayTicks(day)).toEqual(remaining);
  } finally {
    importer.close();
    editor.close();
  }
});

it("@req DATA-008 serializes a normal append against an import and announces only changed commits", async () => {
  const factory = freshFactory();
  const channel = crypto.randomUUID();
  const first = await openStore({ factory, channel });
  const second = await openStore({ factory, channel });
  try {
    await first.putPacks([packOf("test-pack")]);
    const post = vi.spyOn(BroadcastChannel.prototype, "postMessage");
    const imported = attemptOf(1, { "1": "bad" });
    const appended = attemptOf(2, { "1": "ok" });
    await Promise.all([
      first.importProgress(file([imported]), false),
      second.appendAttempt(appended),
    ]);
    expect(await first.getAttempts("test-pack", "1.1")).toEqual([imported, appended]);
    expect(post).toHaveBeenCalledTimes(2);
    post.mockClear();
    await first.importProgress(file([imported]), false);
    expect(post).not.toHaveBeenCalled();
    post.mockRestore();
  } finally {
    first.close();
    second.close();
  }
});
