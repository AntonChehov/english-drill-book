import { IDBKeyRange } from "fake-indexeddb";
import { expect, it, vi } from "vitest";
import type { OwnBook } from "../../domain/books/own";
import { attemptOf, fixtures, freshFactory, loadFixture, packOf, snapshot } from "./db.fixture";
import { openStore } from "./store";

vi.stubGlobal("IDBKeyRange", IDBKeyRange);

const file = (name: string) => ({ kind: "file", name }) as FileSystemFileHandle;
const selected: OwnBook<FileSystemFileHandle> = {
  edition: "golitsynsky-9",
  documents: { exercises: file("practice.pdf"), keys: file("answers.pdf") },
};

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

it("@req PACK-005 keeps pack documents independently of the selection and preserves progress on retry", async () => {
  const factory = freshFactory();
  await loadFixture(
    factory,
    fixtures.find(({ version }) => version === 3)!,
  );
  let store = await openStore({ factory });
  const pack = packOf("own-book");
  await store.putOwnBook(selected);
  await store.putOwnPack(pack, selected.documents);
  const attempt = attemptOf(1, { "1": "ok" }, pack.id);
  await store.appendAttempt(attempt);
  await store.putOwnPack(pack, selected.documents);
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
  await store.putOwnPack(pack, selected.documents);
  const before = await snapshot(factory);
  const invalid = { ...pack, title: () => undefined } as unknown as typeof pack;
  await expect(store.putOwnPack(invalid, { exercises: file("new.pdf") })).rejects.toThrow(
    "Storage failed",
  );
  expect(await snapshot(factory)).toEqual(before);
  store.close();
});
