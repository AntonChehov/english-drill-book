import { expect, it } from "vitest";
import { attemptOf, freshFactory } from "./db.fixture";
import { openStore } from "./store";

it("@req DATA-007 reads attempts, days and settings from the same transaction", async () => {
  const factory = freshFactory();
  const reader = await openStore({ factory });
  const writer = await openStore({ factory });
  try {
    const event = attemptOf(1, { "1": "ok" });
    const data = {
      kind: "export" as const,
      formatVersion: 1 as const,
      exportedAt: "2026-11-13T10:00:00.000Z",
      attempts: [event],
      days: { "2026-11-13": ["reading"] },
      settings: { theme: "dark" as const },
    };
    const [snapshot] = await Promise.all([
      reader.exportProgress(),
      writer.importProgress(data, true),
    ]);
    const before = snapshot.attempts.length === 0;
    expect(snapshot.attempts).toEqual(before ? [] : [event]);
    expect(snapshot.days).toEqual(before ? {} : data.days);
    expect(snapshot.settings).toEqual(before ? {} : data.settings);
  } finally {
    reader.close();
    writer.close();
  }
});
