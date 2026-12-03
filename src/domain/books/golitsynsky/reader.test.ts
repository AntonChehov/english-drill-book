import { expect, it } from "vitest";
import { validatePack } from "../../packs/validate";
import type { Line, PageText } from "../types";
import { readGolitsynsky, type GolitsynskyProfile } from "./reader";

const line = (text: string, size = 10.5, y = 100): Line => ({ text, size, x: 40, y });
const page = (number: number, ...lines: Line[]): PageText => ({ page: number, lines });
const profile: GolitsynskyProfile = {
  exercises: [1, 2],
  keys: [1, 2],
  count: 3,
  heading: /^У[пn][рp]ажнение\s+(\d+)$/u,
  unitStarts: [1],
  open: [3],
};
const doc = { sha256: "a".repeat(64), pages: 2 };
const documents = { exercises: doc, keys: doc };
const tasks = [
  page(
    1,
    line("Running header", 10, 49),
    line("Original unit", 18),
    line("Упражнение 1", 11),
    line("Choose the word"),
    line("1. a ___ 2. a ___"),
    line("Упражнение 2", 11),
    line("Describe it"),
    line("A line without numbers"),
  ),
  page(
    2,
    line("Continuation"),
    line("Упражнение 3", 11),
    line("Write freely"),
    line("Your own story"),
  ),
];
const keys = [
  page(
    1,
    line("Original unit", 18),
    line("Упражнение 1"),
    line("1. cat 2. dog"),
    line("Упражнение 2"),
    line("A complete answer"),
  ),
  page(2, line("continued"), line("Упражнение 3")),
];

it("@req PACK-005 pairs original numbered and unnumbered keys, page breaks and explicitly open tasks", () => {
  const result = readGolitsynsky(profile, tasks, keys, documents);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(validatePack(result.pack).ok).toBe(true);
  expect(result.pack.units[0]?.exercises).toEqual([
    {
      id: "1",
      type: "items",
      task: "Choose the word",
      pages: [{ document: "exercises", from: 1, to: 1 }],
      items: [
        { id: "1", prompt: "a ___", accept: ["cat"] },
        { id: "2", prompt: "a ___", accept: ["dog"] },
      ],
    },
    {
      id: "2",
      type: "text",
      task: "Describe it",
      prompt: "A line without numbers\nContinuation",
      model: "A complete answer\ncontinued",
      pages: [{ document: "exercises", from: 1, to: 2 }],
    },
    {
      id: "3",
      type: "open",
      task: "Write freely",
      prompt: "Your own story",
      pages: [{ document: "exercises", from: 2, to: 2 }],
    },
  ]);
});

it("@req PACK-005 refuses duplicate and missing IDs rather than treating a missing key as open", () => {
  const result = readGolitsynsky(
    profile,
    tasks,
    [page(1, line("Упражнение 1"), line("key"), line("Упражнение 1"), line("other"))],
    documents,
  );
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("Expected problems");
  expect(result.problems).toEqual(
    expect.arrayContaining([
      { kind: "key-repeated", id: "1", page: 1 },
      { kind: "key-missing", id: "2" },
    ]),
  );
});

it("@req PACK-005 preserves misleading numbering and special key syntax as full text", () => {
  const special = [
    page(
      1,
      line("Упражнение 1"),
      line("1. (small) cat 2. dog"),
      line("Упражнение 2"),
      line("1. first 3. third"),
      line("Упражнение 3"),
    ),
  ];
  const result = readGolitsynsky(profile, tasks, special, documents);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises.map(({ type }) => type)).toEqual(["text", "text", "open"]);
});
