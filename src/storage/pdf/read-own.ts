import type { DocumentRole } from "../../domain/books/own";
import type { PageText } from "../../domain/books/types";
import { sha256Hex } from "../digest";
import { loadPdfText } from "./text";
import type { ColumnRegion } from "./extract";

export class OwnPdfError extends Error {
  constructor(
    readonly role: DocumentRole,
    readonly reason: "read" | "mismatch" | "text",
  ) {
    super(`${role}: ${reason}`);
  }
}

/** Checks the exact bytes passed to PDF.js, even when a saved file has changed. */
export async function readOwnPdf(
  role: DocumentRole,
  handle: FileSystemFileHandle,
  expected: string,
  columns?: readonly ColumnRegion[],
  allowMismatch = false,
): Promise<{ pages: PageText[]; sha256: string; exact: boolean }> {
  let bytes: Uint8Array<ArrayBuffer>;
  let sha256: string;
  try {
    bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());
    sha256 = await sha256Hex(bytes);
    if (sha256 !== expected && !allowMismatch) throw new OwnPdfError(role, "mismatch");
  } catch (error) {
    if (error instanceof OwnPdfError) throw error;
    throw new OwnPdfError(role, "read");
  }
  const exact = sha256 === expected;
  const pages = await readOwnText(role, bytes, exact ? columns : undefined, !exact);
  return { pages, sha256, exact };
}

export async function readOwnText(
  role: DocumentRole,
  bytes: Uint8Array,
  columns?: readonly ColumnRegion[],
  retainRuns = false,
): Promise<PageText[]> {
  try {
    const pages = await loadPdfText(bytes, columns, retainRuns);
    if (!pages.some(({ lines }) => lines.length)) throw new Error("empty text");
    return pages;
  } catch {
    throw new OwnPdfError(role, "text");
  }
}
