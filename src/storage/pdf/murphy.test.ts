import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { expect, it } from "vitest";
import { readMurphy } from "../../domain/books/murphy/reader";
import type { MurphyProfile } from "../../domain/books/murphy/profiles";
import { extractText } from "./extract";

it("@req PACK-005 rejects duplicate numbered keys hidden by same-baseline subcolumns", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let number = 1; number <= 4; number++) {
    const page = pdf.addPage([400, 800]);
    const draw = (text: string, x: number, top: number) =>
      page.drawText(text, { x, y: 800 - top, size: 10, font });
    if (number === 3) {
      draw("Choose fruit", 125, 90);
      draw("1. round ___", 125, 110);
      draw("2. yellow ___", 125, 125);
    }
    if (number === 4) {
      draw("1.1", 30, 80);
      draw("1. apple", 40, 100);
      draw("2. banana", 40, 115);
      draw("1. pear", 110, 100);
      draw("2. grape", 110, 115);
    }
  }
  const pages = await extractText(pdfjs, await pdf.save(), undefined, [
    { from: 4, to: 4, boundaries: [180, 330] },
  ]);
  const profile: MurphyProfile = {
    id: "essential-4",
    title: "Original practice",
    badges: [[100]],
    keyFrom: 4,
    keyStarts: [30],
    keyPitch: 150,
    open: [],
    selfCheck: [],
    manualKeys: [],
  };
  expect(readMurphy(profile, pages, { sha256: "a".repeat(64), pages: 4 })).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
  });
});
