import { IDBKeyRange } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi, type Mock } from "vitest";
import type { OwnBook } from "../../domain/books/own";
import {
  attemptOf,
  fixtures,
  freshFactory,
  loadFixture,
  packOf,
  snapshot,
  stubFileIdentity,
} from "./db.fixture";
import { openStore } from "./store";

vi.stubGlobal("IDBKeyRange", IDBKeyRange);

const file = (name: string) => ({ kind: "file", name }) as FileSystemFileHandle;
const selected: OwnBook<FileSystemFileHandle> = {
  edition: "golitsynsky-9",
  documents: { exercises: file("practice.pdf"), keys: file("answers.pdf") },
};

let same: Mock<FileSystemFileHandle["isSameEntry"]>;
beforeEach(() => {
  same = stubFileIdentity();
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("@req DATA-001 @req DATA-005 @req DATA-012 @req PACK-005 stores only references, replaces and clears across connections and reload", async () => {
  const factory = freshFactory();
  const first = await openStore({ factory });
  const second = await openStore({ factory });
  await first.putOwnBook(selected);
  expect(await second.getOwnBook()).toEqual(selected);
  const replaced: OwnBook<FileSystemFileHandle> = {
    edition: "essential-4",
    documents: { book: file("book.pdf") },
  };
  await second.putOwnBook(replaced);
  first.close();
  const reopened = await openStore({ factory });
  expect(await reopened.getOwnBook()).toEqual(replaced);
  expect((await snapshot(factory))["ownBook"]).toEqual([replaced]);
  await reopened.clearOwnBook();
  expect(await second.getOwnBook()).toBeUndefined();
  reopened.close();
  second.close();
});

it("@req DATA-005 @req PACK-005 a failed replacement preserves the previous selection", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  await store.putOwnBook(selected);
  const uncloneable = {
    edition: "essential-4",
    documents: { book: () => undefined },
  } as unknown as OwnBook<FileSystemFileHandle>;
  await expect(store.putOwnBook(uncloneable)).rejects.toThrow("Storage failed");
  expect(await store.getOwnBook()).toEqual(selected);
  store.close();
});

it("@req PACK-006 refuses a removed or replaced same-edition selection without touching installed data", async () => {
  const factory = freshFactory();
  const first = await openStore({ factory });
  const second = await openStore({ factory });
  const original: OwnBook<FileSystemFileHandle> = {
    edition: "essential-4",
    documents: { book: file("original.pdf") },
  };
  const replacement: OwnBook<FileSystemFileHandle> = {
    edition: "essential-4",
    documents: { book: file("replacement.pdf") },
  };
  try {
    await first.putOwnBook(original);
    const pack = packOf("essential-4");
    expect(await first.putOwnPack(pack, original)).toBe(true);
    const before = await snapshot(factory);
    await second.putOwnBook(replacement);
    const changed = await snapshot(factory);
    expect(await first.putOwnPack({ ...pack, title: "stale" }, original)).toBe(false);
    expect(await snapshot(factory)).toEqual(changed);
    await second.clearOwnBook();
    const removed = await snapshot(factory);
    expect(await first.putOwnPack({ ...pack, title: "stale" }, original)).toBe(false);
    expect(await snapshot(factory)).toEqual(removed);
    expect(before["packs"]).toEqual(removed["packs"]);
  } finally {
    first.close();
    second.close();
  }
});

it("@req PACK-006 keeps the selection locked until handle identity is checked and installation commits", async () => {
  const factory = freshFactory();
  const first = await openStore({ factory });
  const second = await openStore({ factory });
  await first.putOwnBook(selected);
  let release!: (matches: boolean) => void;
  same.mockReturnValueOnce(
    new Promise<boolean>((resolve) => {
      release = resolve;
    }),
  );
  const installing = first.putOwnPack(packOf("own-book"), selected);
  await vi.waitFor(() => expect(same).toHaveBeenCalled());
  const removing = second.clearOwnBook();
  release(true);
  expect(await installing).toBe(true);
  await removing;
  expect(await second.getOwnBook()).toBeUndefined();
  expect(await second.getPackDocuments("own-book")).toEqual(selected.documents);
  first.close();
  second.close();
});

it("@req PACK-006 aborts installation when handle comparison fails", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  await store.putOwnBook(selected);
  const before = await snapshot(factory);
  same.mockRejectedValueOnce(new Error("comparison failed"));
  await expect(store.putOwnPack(packOf("own-book"), selected)).rejects.toThrow("Storage failed");
  expect(await snapshot(factory)).toEqual(before);
  store.close();
});

it("@req PACK-005 keeps pack documents independently of the selection and preserves progress on retry", async () => {
  const factory = freshFactory();
  await loadFixture(
    factory,
    fixtures.find(({ version }) => version === 3)!,
  );
  let store = await openStore({ factory });
  const pack = packOf("own-book");
  await store.putOwnBook(selected);
  await store.putOwnPack(pack, selected);
  const attempt = attemptOf(1, { "1": "ok" }, pack.id);
  await store.appendAttempt(attempt);
  await store.putOwnPack(pack, selected);
  await store.clearOwnBook();
  await store.putOwnBook({ edition: "essential-4", documents: { book: file("other.pdf") } });
  store.close();
  store = await openStore({ factory });
  expect(await store.getPackDocuments(pack.id)).toEqual(selected.documents);
  expect(await store.getPacks()).toContainEqual(pack);
  expect(await store.getAttempts(pack.id, "1.1")).toEqual([attempt]);
  store.close();
});

it("@req PACK-005 rolls back the pack and file references together on a write failure", async () => {
  const factory = freshFactory();
  const store = await openStore({ factory });
  const pack = packOf("own-book");
  await store.putOwnBook(selected);
  await store.putOwnPack(pack, selected);
  const before = await snapshot(factory);
  const invalid = { ...pack, title: () => undefined } as unknown as typeof pack;
  await expect(store.putOwnPack(invalid, selected)).rejects.toThrow("Storage failed");
  expect(await snapshot(factory)).toEqual(before);
  store.close();
});
