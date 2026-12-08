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
): Promise<PageText[]> {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());
    if ((await sha256Hex(bytes)) !== expected) throw new OwnPdfError(role, "mismatch");
  } catch (error) {
    if (error instanceof OwnPdfError) throw error;
    throw new OwnPdfError(role, "read");
  }
  try {
    const pages = await loadPdfText(bytes, columns);
    if (!pages.some(({ lines }) => lines.length)) throw new Error("empty text");
    return pages;
  } catch {
    throw new OwnPdfError(role, "text");
  }
}
