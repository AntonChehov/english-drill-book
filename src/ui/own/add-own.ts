import hashes from "../../domain/books/own-hashes.json";
import type { OwnBook } from "../../domain/books/own";
import type { ReadProblemKind, ReadResult } from "../../domain/books/types";
import { golitsynskyProfile, readGolitsynsky } from "../../domain/books/golitsynsky/reader";
import { englishProfile, essentialProfile } from "../../domain/books/murphy/profiles";
import { readMurphy } from "../../domain/books/murphy/reader";
import { recogniseMurphy } from "../../domain/books/murphy/recognise";
import { validatePack, type PackError } from "../../domain/packs/validate";
import { readOwnPdf, readOwnText } from "../../storage/pdf/read-own";

export class OwnPackError extends Error {
  constructor(readonly details: string) {
    super(details);
  }
}

const problems: Record<ReadProblemKind, string> = {
  "unit-missing": "не найден раздел",
  "unit-repeated": "неоднозначное расположение раздела",
  "unit-unexpected": "неожиданный раздел",
  "exercise-missing": "не найдено упражнение",
  "exercise-repeated": "упражнение повторяется",
  "exercise-unexpected": "неожиданное упражнение",
  "exercise-empty": "пустое упражнение",
  "item-sequence": "неверный порядок пунктов",
  "key-section-missing": "не найден раздел ключей",
  "key-missing": "не найден ключ",
  "key-repeated": "неоднозначное расположение ключа",
  "key-unexpected": "неожиданный ключ",
  "key-mismatch": "ключ не совпадает с упражнением",
};

export async function readOwnPack({ edition, documents }: OwnBook<FileSystemFileHandle>) {
  let read;
  if (edition === "golitsynsky-9") {
    const exercises = await readOwnPdf(
      "exercises",
      documents.exercises!,
      hashes[edition].exercises,
    );
    const keys = await readOwnPdf("keys", documents.keys!, hashes[edition].keys);
    read = readGolitsynsky(golitsynskyProfile, exercises.pages, keys.pages, {
      exercises: { sha256: exercises.sha256, pages: exercises.pages.length },
      keys: { sha256: keys.sha256, pages: keys.pages.length },
    });
  } else {
    const profile = edition === "essential-4" ? essentialProfile : englishProfile;
    const columns = profile.keyStarts.map((start, index) => ({
      from: profile.keyFrom + index,
      to: profile.keyFrom + index,
      boundaries: [start + profile.keyPitch - 10, start + 2 * profile.keyPitch - 10],
    }));
    const result = await readOwnPdf("book", documents.book!, hashes[edition].book, columns, true);
    const document = { sha256: result.sha256, pages: result.pages.length };
    read = result.exact
      ? readMurphy(profile, result.pages, document)
      : recogniseMurphy(profile, result.pages, document);
  }
  return validated(read);
}

export async function recogniseOwnBytes(
  edition: "essential-4" | "english-4",
  bytes: Uint8Array,
  sha256: string,
) {
  const pages = await readOwnText("book", bytes, undefined, true);
  return validated(
    recogniseMurphy(edition === "essential-4" ? essentialProfile : englishProfile, pages, {
      sha256,
      pages: pages.length,
    }),
  );
}

function validated(read: ReadResult) {
  if (!read.ok) {
    const first = read.problems[0]!;
    throw new OwnPackError(
      `${problems[first.kind]}${first.id ? ` ${first.id}` : ""} (ошибок: ${read.problems.length})`,
    );
  }
  const validation = validatePack(read.pack);
  if (!validation.ok)
    throw new OwnPackError(
      validation.errors.map(({ path, rule }: PackError) => `${path || "/"}: ${rule}`).join(", "),
    );
  return validation.pack;
}
