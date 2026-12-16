// The book a pages panel draws from: the demo PDF is fetched from the app's own origin once and
// opened once, then reused by every unit. A failure is not kept, so repeating fetches it again,
// without reloading the page.

import { demoBooks } from "../../domain/books/demo/profiles";
import { editions } from "../../domain/books/own";
import type { Pack, PageRef, Unit } from "../../domain/packs/types";
import { openPdf, type PdfPages } from "../../storage/pdf/render";
import { PdfLibraryLoadError } from "../../storage/pdf/text";
import { loadStaticFile, StaticFileError } from "../../storage/static-files";

export type { PdfPages };

/** Why the pages cannot be shown. */
export type PagesFailure =
  /** The book or the PDF library did not arrive: no connection. */
  | "offline"
  /** The file arrived and could not be drawn. */
  | "failed"
  /** The app has no file for this pack. */
  | "missing"
  /** The saved pack describes a different edition of the demo PDF. */
  | "outdated"
  | "permission";

export class PagesError extends Error {
  constructor(readonly failure: PagesFailure) {
    super(`The pages cannot be shown: ${failure}`);
    this.name = "PagesError";
  }
}

const opened = new Map<string, Promise<PdfPages>>();

/** The file of the app that holds the pages of `pack`: a demo book's PDF. */
export function fileOf(pack: Pick<Pack, "id">): string | undefined {
  return demoBooks.find((book) => book.profile.id === pack.id)?.file;
}

/** The saved own-book document that contains the study pages. */
export function localPageRole(pack: Pick<Pack, "id"> | undefined) {
  return editions.find(({ id }) => id === pack?.id)?.roles[0];
}

async function open(file: string): Promise<PdfPages> {
  let bytes: Uint8Array;
  try {
    bytes = await loadStaticFile(file);
  } catch (error) {
    const offline = error instanceof StaticFileError && error.failure.kind === "network";
    throw new PagesError(offline ? "offline" : "failed");
  }
  try {
    return await openPdf(bytes);
  } catch (error) {
    throw new PagesError(error instanceof PdfLibraryLoadError ? "offline" : "failed");
  }
}

/** The opened book of `pack`, fetched and opened on first use. */
export function bookOf(pack: Pick<Pack, "id" | "source">): Promise<PdfPages> {
  const demo = demoBooks.find((book) => book.profile.id === pack.id);
  if (demo === undefined) return Promise.reject(new PagesError("missing"));
  if (
    !pack.source?.documents?.some(
      ({ role, sha256 }) => role === "book" && sha256 === demo.document.sha256,
    )
  )
    return Promise.reject(new PagesError("outdated"));
  const file = demo.file;
  let book = opened.get(file);
  if (book === undefined) {
    book = open(file);
    opened.set(file, book);
    book.catch(() => opened.delete(file));
  }
  return book;
}

/** The page numbers of `pages`, in order, each once, in the document `role`. */
export function pageNumbers(pages: readonly PageRef[] | undefined, role = "book"): number[] {
  const numbers = new Set<number>();
  for (const { document, from, to } of pages ?? []) {
    if (document !== role) continue;
    for (let page = from; page <= to; page++) numbers.add(page);
  }
  return [...numbers].toSorted((a, b) => a - b);
}

/** The page numbers of `pages` in the document the pages of `pack` are drawn from. */
export function pagesOf(pages: readonly PageRef[] | undefined, pack: Pack | undefined): number[] {
  return pageNumbers(pages, localPageRole(pack) ?? "book");
}

/** Existing imported packs carry their page references on each exercise. */
export function unitPages(unit: Unit | undefined, pack: Pack | undefined): number[] {
  return pagesOf(
    localPageRole(pack) === "exercises"
      ? unit?.exercises.flatMap((exercise) => exercise.pages ?? [])
      : unit?.pages,
    pack,
  );
}
