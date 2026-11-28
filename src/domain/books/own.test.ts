import { describe, expect, it } from "vitest";
import { editions, missingRoles } from "./own";
import hashes from "./own-hashes.json";

describe("own book editions", () => {
  it("@req PACK-005 requires one book or both exercises and keys", () => {
    expect(editions).toHaveLength(3);
    for (const edition of editions.slice(0, 2)) {
      expect(missingRoles(edition.id, {})).toEqual(["book"]);
      expect(missingRoles(edition.id, { book: "file" })).toEqual([]);
    }
    expect(missingRoles("golitsynsky-9", { exercises: "file" })).toEqual(["keys"]);
    expect(missingRoles("golitsynsky-9", { keys: "file" })).toEqual(["exercises"]);
    expect(missingRoles("golitsynsky-9", { exercises: "file", keys: "file" })).toEqual([]);
  });
});

it("@req PACK-006 every edition has a SHA-256 for exactly its document roles", () => {
  expect(Object.keys(hashes).toSorted()).toEqual(editions.map(({ id }) => id).toSorted());
  for (const edition of editions) {
    const documents = hashes[edition.id];
    expect(Object.keys(documents).toSorted()).toEqual([...edition.roles].toSorted());
    for (const hash of Object.values(documents)) expect(hash).toMatch(/^[a-f0-9]{64}$/u);
  }
});
