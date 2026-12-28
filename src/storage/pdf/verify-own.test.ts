import { describe, expect, it, vi } from "vitest";
import { sha256Hex } from "../digest";
import { verifyOwn } from "./verify-own";

const bytes = (text: string) => new TextEncoder().encode(text);
it("@req PACK-006 recognises the same unfamiliar snapshot without weakening Golitsynsky", async () => {
  const content = new TextEncoder().encode("new copy");
  const file = handle("new copy");
  const getFile = vi.spyOn(file, "getFile");
  const recognise = vi.fn<(data: Uint8Array, hash: string) => Promise<void>>().mockResolvedValue();
  const expected = {
    "essential-4": { book: "expected" },
    "english-4": { book: "expected" },
    "golitsynsky-9": { exercises: "expected", keys: "expected" },
  };
  await expect(
    verifyOwn("essential-4", { book: file }, expected, recognise),
  ).resolves.toBeUndefined();
  expect(recognise).toHaveBeenCalledWith(content, await sha256Hex(content));
  expect(getFile).toHaveBeenCalledTimes(1);
  recognise.mockClear();
  await expect(
    verifyOwn("golitsynsky-9", { exercises: file, keys: file }, expected, recognise),
  ).resolves.toEqual({ role: "exercises", reason: "mismatch" });
  expect(recognise).not.toHaveBeenCalled();
});

const handle = (text: string) =>
  ({
    getFile: async () => ({ arrayBuffer: async () => bytes(text).buffer }),
  }) as FileSystemFileHandle;

describe("@req PACK-006 own PDF verification", () => {
  it("accepts matching files and refuses another edition, swapped roles and unreadable files", async () => {
    const book = await sha256Hex(bytes("original book"));
    const exercises = await sha256Hex(bytes("original exercises"));
    const keys = await sha256Hex(bytes("original keys"));
    const hashes = {
      "essential-4": { book },
      "english-4": { book: exercises },
      "golitsynsky-9": { exercises, keys },
    };
    expect(
      await verifyOwn("essential-4", { book: handle("original book") }, hashes),
    ).toBeUndefined();
    expect(await verifyOwn("english-4", { book: handle("original book") }, hashes)).toEqual({
      role: "book",
      reason: "mismatch",
    });
    expect(
      await verifyOwn(
        "golitsynsky-9",
        { exercises: handle("original keys"), keys: handle("original exercises") },
        hashes,
      ),
    ).toEqual({ role: "exercises", reason: "mismatch" });
    expect(
      await verifyOwn(
        "golitsynsky-9",
        { exercises: handle("original exercises"), keys: handle("original keys") },
        hashes,
      ),
    ).toBeUndefined();
    expect(
      await verifyOwn(
        "golitsynsky-9",
        { exercises: handle("original exercises"), keys: handle("wrong keys") },
        hashes,
      ),
    ).toEqual({ role: "keys", reason: "mismatch" });
    expect(
      await verifyOwn(
        "essential-4",
        {
          book: {
            getFile: async () => {
              throw new Error();
            },
          } as unknown as FileSystemFileHandle,
        },
        hashes,
      ),
    ).toEqual({ role: "book", reason: "read" });
    expect(
      await verifyOwn(
        "essential-4",
        { book: handle("original book") },
        {
          ...hashes,
          "essential-4": { book: null },
        },
      ),
    ).toEqual({
      role: "book",
      reason: "unavailable",
    });
  });
});
