import { expect, it } from "vitest";
import { attemptOf, freshFactory, snapshot } from "./db.fixture";
import { openStore } from "./store";
import { decodeProgressExport, type ProgressExport } from "./transfer";

it("@req DATA-008 rejects impossible dates in all export fields before writing", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  try {
    const before = await snapshot(factory);
    const valid: ProgressExport = {
      kind: "export",
      formatVersion: 1,
      exportedAt: "2024-02-29T12:00:00Z",
      attempts: [attemptOf(1, {}), attemptOf(2, {})],
      days: { "2000-02-29": ["read"] },
    };
    const invalidInstants = [
      "9999-12-32T00:00:00Z",
      "2100-02-29T00:00:00Z",
      "2024-04-31T00:00:00Z",
      "2024-00-01T00:00:00Z",
      "2024-01-00T00:00:00Z",
      "2024-01-01T24:00:00Z",
      "2024-01-01T23:60:00Z",
      "2024-01-01T23:59:60Z",
    ];
    const invalid = [
      ...invalidInstants.map((at) => ({
        ...valid,
        attempts: [valid.attempts[0]!, { ...valid.attempts[1]!, at }],
      })),
      { ...valid, exportedAt: "2026-02-29T00:00:00Z" },
      { ...valid, days: { "2026-02-29": ["read"] } },
      { ...valid, days: { "2026-13-01": ["read"] } },
    ];
    for (const data of invalid) {
      await expect(decodeProgressExport(JSON.stringify(data))).rejects.toThrow(
        "Invalid progress export",
      );
      await expect(store.importProgress(data, true)).rejects.toThrow("Invalid progress export");
      expect(await snapshot(factory)).toEqual(before);
    }
    const edge = {
      ...valid,
      exportedAt: "0000-02-29T00:00:00Z",
      attempts: [{ ...valid.attempts[0]!, at: "9999-12-31T23:59:59.999Z" }],
      days: { "2400-02-29": ["read"] },
    };
    expect(await decodeProgressExport(JSON.stringify(edge))).toEqual(edge);
  } finally {
    store.close();
  }
});
