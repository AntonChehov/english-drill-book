// The text layer of a PDF as pages of lines. The one place that reads what pdf.js reports; the
// library itself is passed in, so tests in Node can give the build made for Node.

import { linesFromRuns, type TextRun } from "../../domain/books/lines";
import type { PageText } from "../../domain/books/types";

export type PdfJs = Pick<typeof import("pdfjs-dist"), "getDocument">;
type PdfWorker = InstanceType<typeof import("pdfjs-dist").PDFWorker>;

export interface ColumnRegion {
  readonly from: number;
  readonly to: number;
  readonly boundaries: readonly number[];
}

/** Coordinates are kept to a hundredth of a point, so the same file gives the same numbers. */
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Reads every page of the PDF in `data`. pdf.js may take over the buffer, so the caller keeps
 * no use of it. Fonts are not loaded and nothing is fetched: only the text layer is read. With
 * `worker`, pdf.js uses that worker, which the caller destroys; without, it starts its own.
 */
export async function extractText(
  pdfjs: PdfJs,
  data: Uint8Array,
  worker?: PdfWorker,
  columns: readonly ColumnRegion[] = [],
  retainRuns = false,
): Promise<PageText[]> {
  const task = pdfjs.getDocument({
    data,
    ...(worker && { worker }),
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
    useWasm: false,
    enableXfa: false,
    stopAtErrors: true,
  });
  try {
    const document = await task.promise;
    const pages: PageText[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const top = page.view[3] ?? 0;
      const content = await page.getTextContent();
      const runs: TextRun[] = [];
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const [, , c = 0, d = 0, x = 0, y = 0] = item.transform as number[];
        runs.push({
          text: item.str,
          x: round(x),
          y: round(top - y),
          width: round(item.width),
          size: round(Math.hypot(c, d)),
        });
      }
      const region = columns.find(({ from, to }) => number >= from && number <= to);
      const lines = region
        ? [Number.NEGATIVE_INFINITY, ...region.boundaries].flatMap((start, index, starts) =>
            linesFromRuns(
              runs.filter(({ x }) => x >= start && x < (starts[index + 1] ?? Infinity)),
            ),
          )
        : linesFromRuns(runs);
      pages.push({ page: number, lines, ...((columns.length || retainRuns) && { runs }) });
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
