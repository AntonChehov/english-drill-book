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
): Promise<{ role: DocumentRole; reason: "unavailable" | "read" | "mismatch" } | undefined> {
  for (const role of editions.find((item) => item.id === edition)!.roles) {
    const hash = expected[edition][role];
    if (!hash) return { role, reason: "unavailable" };
    try {
      const file = await documents[role]!.getFile();
      if ((await sha256Hex(new Uint8Array(await file.arrayBuffer()))) !== hash)
        return { role, reason: "mismatch" };
    } catch {
      return { role, reason: "read" };
    }
  }
}
