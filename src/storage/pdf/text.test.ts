/// <reference types="node" />
// The reader's tests read demo/<book>.text.json, the text pdf.js takes from the committed PDFs.
// This test takes it again with the pinned pdf.js and fails when the two differ, so the fixture
// cannot drift from the files. `pnpm demo:build` rewrites the fixtures.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { PageText } from "../../domain/books/types";
import { extractText } from "./extract";

const root = new URL("../../../", import.meta.url);

const formatPage = ({ page, lines }: PageText) =>
  `  {\n    "page": ${page},\n    "lines": [\n${lines.map((line) => `      ${JSON.stringify(line)}`).join(",\n")}\n    ]\n  }`;

/** JSON with one printed line per line of the file, so that a change of layout reads as a diff. */
function formatPages(pages: readonly PageText[]): string {
  return `[\n${pages.map(formatPage).join(",\n")}\n]\n`;
}

describe("extractText", () => {
  for (const book of ["course", "drills"]) {
    it(`@req PACK-003 takes from public/demo/${book}.pdf the text of demo/${book}.text.json`, async () => {
      const bytes = readFileSync(fileURLToPath(new URL(`public/demo/${book}.pdf`, root)));
      const pages = await extractText(pdfjs, new Uint8Array(bytes));

      expect(pages.length).toBeGreaterThan(4);
      await expect(formatPages(pages)).toMatchFileSnapshot(
        fileURLToPath(new URL(`demo/${book}.text.json`, root)),
      );
    });
  }

  it("refuses a file that is not a PDF", async () => {
    const bytes = new TextEncoder().encode("not a PDF at all");
    await expect(extractText(pdfjs, bytes)).rejects.toThrow("Invalid PDF structure");
  });

  it("@req PACK-006 retains uncolumned runs only when requested", async () => {
    const document = await PDFDocument.create();
    const page = document.addPage([600, 800]);
    page.drawText("left", { x: 40, y: 700 });
    page.drawText("right", { x: 240, y: 700 });
    const bytes = await document.save();
    const plain = await extractText(pdfjs, bytes.slice());
    const retained = await extractText(pdfjs, bytes.slice(), undefined, undefined, true);
    expect(plain[0]?.runs).toBeUndefined();
    expect(retained[0]?.lines).toEqual(plain[0]?.lines);
    expect(retained[0]?.runs?.filter(({ text }) => text.trim()).map(({ text }) => text)).toEqual([
      "left",
      "right",
    ]);
  });

  it("@req PACK-005 reads same-baseline key columns in column order", async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const page = document.addPage([600, 800]);
    for (const [text, x, y] of [
      ["first top", 40, 700],
      ["first bottom", 40, 680],
      ["second top", 240, 700],
      ["second bottom", 240, 680],
      ["third top", 440, 700],
    ] as const)
      page.drawText(text, { x, y, size: 10, font });
    const bytes = await document.save();
    const pages = await extractText(pdfjs, bytes, undefined, [
      { from: 1, to: 1, boundaries: [200, 400] },
    ]);
    expect(pages[0]?.lines.map(({ text }) => text)).toEqual([
      "first top",
      "first bottom",
      "second top",
      "second bottom",
      "third top",
    ]);
    expect(pages[0]?.runs?.filter(({ text }) => text.trim()).map(({ text }) => text)).toEqual([
      "first top",
      "first bottom",
      "second top",
      "second bottom",
      "third top",
    ]);
  });
});
