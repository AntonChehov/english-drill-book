import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { expect, it } from "vitest";
import { extractText } from "./extract";
import { readGolitsynsky, type GolitsynskyProfile } from "../../domain/books/golitsynsky/reader";

async function fixture(pages: readonly (readonly [string, number][])[]) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const page = pdf.addPage([400, 567]);
    lines.forEach(([text, size], index) =>
      page.drawText(text, { x: 40, y: 467 - index * 18, size, font }),
    );
  }
  return new Uint8Array(await pdf.save());
}

it("@req PACK-005 extracts and pairs synthetic PDFs over page breaks", async () => {
  const exercises = await fixture([
    [
      ["Invented unit", 18],
      ["Exercise 1", 11],
      ["Choose", 10.5],
      ["1. a 2. b", 10.5],
      ["Exercise 2", 11],
      ["Describe", 10.5],
      ["A prompt", 10.5],
    ],
    [["continues here", 10.5]],
  ]);
  const keys = await fixture([
    [
      ["Exercise 1", 11],
      ["1. cat 2. dog", 10.5],
      ["Exercise 2", 11],
      ["A whole answer", 10.5],
    ],
  ]);
  const profile: GolitsynskyProfile = {
    exercises: [1, 2],
    keys: [1, 1],
    count: 2,
    unitStarts: [1],
    open: [],
    heading: /^Exercise (\d+)$/u,
  };
  const doc = { sha256: "a".repeat(64), pages: 2 };
  const result = readGolitsynsky(
    profile,
    await extractText(pdfjs, exercises),
    await extractText(pdfjs, keys),
    { exercises: doc, keys: { ...doc, pages: 1 } },
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises.map(({ type }) => type)).toEqual(["items", "text"]);
  expect(result.pack.units[0]?.exercises[1]?.pages).toEqual([
    { document: "exercises", from: 1, to: 2 },
  ]);
});

it("@req PACK-005 detects duplicate and absent keys and preserves ambiguous numbering and open exercises in synthetic PDFs", async () => {
  const exercises = await extractText(
    pdfjs,
    await fixture([
      [
        ["Invented unit", 18],
        ["Exercise 1", 11],
        ["Choose", 10.5],
        ["1. a 2. b", 10.5],
        ["Exercise 2", 11],
        ["Write", 10.5],
        ["A story", 10.5],
      ],
    ]),
  );
  const duplicate = await extractText(
    pdfjs,
    await fixture([
      [
        ["Exercise 1", 11],
        ["1. cat 3. dog", 10.5],
        ["Exercise 1", 11],
        ["A duplicate", 10.5],
      ],
    ]),
  );
  const profile: GolitsynskyProfile = {
    exercises: [1, 1],
    keys: [1, 1],
    count: 2,
    unitStarts: [1],
    open: [2],
    heading: /^Exercise (\d+)$/u,
  };
  const doc = { sha256: "a".repeat(64), pages: 1 };
  const rejected = readGolitsynsky(profile, exercises, duplicate, { exercises: doc, keys: doc });
  expect(rejected.ok).toBe(false);
  if (rejected.ok) throw new Error("Expected problems");
  expect(rejected.problems).toEqual(
    expect.arrayContaining([
      { kind: "key-repeated", id: "1", page: 1 },
      { kind: "key-missing", id: "2" },
    ]),
  );
  const keys = await extractText(
    pdfjs,
    await fixture([
      [
        ["Exercise 1", 11],
        ["1. cat 3. dog", 10.5],
        ["Exercise 2", 11],
      ],
    ]),
  );
  const result = readGolitsynsky(profile, exercises, keys, { exercises: doc, keys: doc });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises.map(({ type }) => type)).toEqual(["text", "open"]);
});
