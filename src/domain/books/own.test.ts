import { describe, expect, it } from "vitest";
import { editions, missingRoles } from "./own";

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
