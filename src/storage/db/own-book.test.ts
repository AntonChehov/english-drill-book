import { expect, it } from "vitest";
import type { OwnBook } from "../../domain/books/own";
import { freshFactory, snapshot } from "./db.fixture";
import { openStore } from "./store";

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
