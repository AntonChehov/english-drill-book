import hashes from "../../domain/books/own-hashes.json";
import type { Documents } from "../../domain/books/own";
import type { ReadProblemKind } from "../../domain/books/types";
import { golitsynskyProfile, readGolitsynsky } from "../../domain/books/golitsynsky/reader";
import { validatePack, type PackError } from "../../domain/packs/validate";
import { readOwnPdf } from "../../storage/pdf/read-own";

export class OwnPackError extends Error {
  constructor(readonly details: string) {
    super(details);
  }
}

const problems: Record<ReadProblemKind, string> = {
  "unit-missing": "не найден раздел",
  "unit-repeated": "раздел повторяется",
  "unit-unexpected": "неожиданный раздел",
  "exercise-missing": "не найдено упражнение",
  "exercise-repeated": "упражнение повторяется",
  "exercise-unexpected": "неожиданное упражнение",
  "exercise-empty": "пустое упражнение",
  "item-sequence": "неверный порядок пунктов",
  "key-section-missing": "не найден раздел ключей",
  "key-missing": "не найден ключ",
  "key-repeated": "ключ повторяется",
  "key-unexpected": "неожиданный ключ",
  "key-mismatch": "ключ не совпадает с упражнением",
};

export async function readOwnPack(documents: Documents<FileSystemFileHandle>) {
  const exercises = await readOwnPdf(
    "exercises",
    documents.exercises!,
    hashes["golitsynsky-9"].exercises,
  );
  const keys = await readOwnPdf("keys", documents.keys!, hashes["golitsynsky-9"].keys);
  const read = readGolitsynsky(golitsynskyProfile, exercises, keys, {
    exercises: { sha256: hashes["golitsynsky-9"].exercises, pages: exercises.length },
    keys: { sha256: hashes["golitsynsky-9"].keys, pages: keys.length },
  });
  if (!read.ok) {
    const first = read.problems[0]!;
    throw new OwnPackError(`${problems[first.kind]} ${first.id} (ошибок: ${read.problems.length})`);
  }
  const validation = validatePack(read.pack);
  if (!validation.ok)
    throw new OwnPackError(
      validation.errors.map(({ path, rule }: PackError) => `${path || "/"}: ${rule}`).join(", "),
    );
  return validation.pack;
}
