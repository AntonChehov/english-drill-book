import hashes from "../../domain/books/own-hashes.json";
import {
  editions,
  type DocumentRole,
  type Documents,
  type EditionId,
} from "../../domain/books/own";
import { sha256Hex } from "../digest";

type Hashes = Record<EditionId, Documents<string | null>>;

export async function verifyOwn(
  edition: EditionId,
  documents: Documents<FileSystemFileHandle>,
  expected: Hashes = hashes,
  recognise?: (bytes: Uint8Array, sha256: string) => Promise<void>,
): Promise<{ role: DocumentRole; reason: "unavailable" | "read" | "mismatch" } | undefined> {
  for (const role of editions.find((item) => item.id === edition)!.roles) {
    const hash = expected[edition][role];
    if (!hash) return { role, reason: "unavailable" };
    let bytes: Uint8Array<ArrayBuffer>;
    let actual: string;
    try {
      const file = await documents[role]!.getFile();
      bytes = new Uint8Array(await file.arrayBuffer());
      actual = await sha256Hex(bytes);
    } catch {
      return { role, reason: "read" };
    }
    if (actual !== hash) {
      if (edition !== "golitsynsky-9" && recognise) await recognise(bytes, actual);
      else return { role, reason: "mismatch" };
    }
  }
}
