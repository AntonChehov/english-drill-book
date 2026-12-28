import { linesFromRuns } from "../lines";
import type { DocumentInfo, Line, PageText, ReadProblem, ReadResult } from "../types";
import type { MurphyProfile } from "./profiles";
import { readMurphy } from "./reader";

function keyLabel(profile: MurphyProfile, index: number, start: number, line: Line): boolean {
  const { text, x, y } = line;
  const column = Math.round((x - start) / profile.keyPitch);
  return (
    y >= 40 &&
    y < 1090 &&
    column >= 0 &&
    column < 3 &&
    Math.abs(x - start - column * profile.keyPitch) < 9 &&
    (/^\d+\s*\.\s*\d+$/u.test(text.trim()) ||
      (profile.id === "english-4" &&
        /^\d+\.\d+\s+\d+$/u.test(text.trim()) &&
        ((profile.keyFrom + index === 345 && Math.abs(y - 665.28) < 2) ||
          (profile.keyFrom + index === 348 && Math.abs(y - 239.03) < 2))))
  );
}

function badgeOccurrences(text: string, id: string, ordinal: number): number {
  const marker = text.replace(/\s+/gu, "");
  for (const token of [id, String(ordinal)]) {
    const count = marker.length / token.length;
    if (Number.isInteger(count) && count > 0 && token.repeat(count) === marker) return count;
  }
  return 0;
}

/** Locate the calibrated layout without assuming that PDF pages have one common offset. */
export function recogniseMurphy(
  profile: MurphyProfile,
  pages: readonly PageText[],
  document: DocumentInfo,
): ReadResult {
  const problems: ReadProblem[] = [];
  const logical: PageText[] = [];
  const physical = new Map<number, number>();
  const sorted = pages
    .toSorted((a, b) => a.page - b.page)
    .map((page) => ({
      ...page,
      runs: page.runs ?? [],
    }));
  const expected = new Set(
    profile.badges.flatMap((badges, unit) =>
      badges.map((_, exercise) => `${unit + 1}.${exercise + 1}`),
    ),
  );
  const add = (number: number, page: (typeof sorted)[number], lines = linesFromRuns(page.runs)) => {
    logical.push({ ...page, page: number, lines });
    physical.set(number, page.page);
  };
  const headings = profile.badges.map((_, index) =>
    sorted.flatMap((page) => {
      const runs = page.runs.filter(({ x, y, size }) => x < 200 && y < 110 && size >= 20);
      const named = linesFromRuns(runs).flatMap(({ text }) =>
        [...text.matchAll(new RegExp(`(?:^|\\s)unit\\s*${index + 1}(?=\\s|$)`, "giu"))].map(
          () => page,
        ),
      );
      const numeric = linesFromRuns(runs.filter(({ x }) => x < 100)).filter(
        ({ text, size }) => size >= 24 && text === String(index + 1),
      );
      return [...named, ...numeric.map(() => page)];
    }),
  );
  for (const [index, matches] of headings.entries())
    if (matches.length > 1) problems.push({ kind: "unit-repeated", id: String(index + 1) });
  if (problems.length) return { ok: false, problems };
  let previous = 0;
  for (const [index, badges] of profile.badges.entries()) {
    const unit = index + 1;
    const theory = headings[index]![0];
    if (!theory) {
      problems.push({ kind: "unit-missing", id: String(unit) });
      continue;
    }
    const candidates = sorted.filter(
      (page) =>
        page.page > theory.page &&
        badges.some(
          (bottom, position) =>
            linesFromRuns(
              page.runs.filter(({ x, y }) => x < 110 && Math.abs(y - bottom) <= 25),
            ).some(({ text }) => badgeOccurrences(text, `${unit}.${position + 1}`, position + 1)) &&
            page.runs.some(
              ({ text, x, y }) =>
                x >= 100 &&
                y >= bottom - 22 &&
                y < (badges[position + 1] ?? 1018) - 18 &&
                !!text.trim(),
            ),
        ),
    );
    const nextHeading = headings[index + 1]?.[0];
    const firstKey =
      index === profile.badges.length - 1
        ? sorted.find(
            (page) =>
              page.page > theory.page &&
              linesFromRuns(
                page.runs.filter(
                  ({ x }) => x >= profile.keyStarts[0]! - 9 && x < profile.keyStarts[0]! + 60,
                ),
              ).some(
                ({ text, x }) =>
                  text.replace(/\s+/gu, "") === "1.1" && Math.abs(x - profile.keyStarts[0]!) < 9,
              ),
          )
        : undefined;
    const boundary = nextHeading?.page ?? firstKey?.page ?? Infinity;
    const within = candidates.filter((page) => page.page < boundary);
    if (theory.page <= previous || within.length !== 1) {
      problems.push({
        kind: within.length > 1 ? "exercise-repeated" : "exercise-missing",
        id: String(unit),
      });
      continue;
    }
    const exercisePage = within[0]!;
    for (const [position, bottom] of badges.entries()) {
      const id = `${unit}.${position + 1}`;
      const markers = linesFromRuns(
        exercisePage.runs.filter(({ x, y }) => x < 110 && Math.abs(y - bottom) <= 25),
      ).reduce((count, { text }) => count + badgeOccurrences(text, id, position + 1), 0);
      if (markers !== 1)
        problems.push({
          kind: markers ? "exercise-repeated" : "exercise-missing",
          id,
          page: exercisePage.page,
        });
    }
    add(unit * 2, theory);
    add(unit * 2 + 1, exercisePage, linesFromRuns(exercisePage.runs.filter(({ x }) => x >= 100)));
    previous = exercisePage.page;
  }
  if (problems.length) return { ok: false, problems };

  let keyIndex = 0;
  let lastKey = -1;
  let continuation = false;
  const order = new Map([...expected].map((id, index) => [id, index]));
  const seen = new Set<string>();
  for (const page of sorted.filter((item) => item.page > previous)) {
    const runs = page.runs;
    const possible = [
      ...new Map(
        [...new Set(profile.keyStarts)]
          .flatMap((start) => {
            const boundaries = [start + profile.keyPitch - 10, start + 2 * profile.keyPitch - 10];
            return [-Infinity, ...boundaries]
              .flatMap((left, index) =>
                linesFromRuns(
                  runs.filter(({ x }) => x >= left && x < (boundaries[index] ?? Infinity)),
                ),
              )
              .filter((line) => keyLabel(profile, keyIndex, start, line));
          })
          .map((line) => [`${line.x}:${line.y}`, line] as const),
      ).values(),
    ];
    const start = profile.keyStarts[keyIndex];
    if (!possible.length) {
      if (
        continuation &&
        start !== undefined &&
        runs.some(
          ({ text, x, y }) =>
            text.trim() &&
            y >= 40 &&
            y < 150 &&
            x >= start - 10 &&
            x < start + 3 * profile.keyPitch,
        )
      ) {
        const later = sorted.filter((candidate) => candidate.page > page.page);
        const keyLines = (candidate: (typeof sorted)[number]) =>
          Array.from({ length: 3 }, (_, column) =>
            linesFromRuns(
              candidate.runs.filter(
                ({ x }) =>
                  x >= start + column * profile.keyPitch - 10 &&
                  x < start + (column + 1) * profile.keyPitch - 10,
              ),
            ),
          ).flat();
        const nextLabel = later.findIndex((candidate) =>
          keyLines(candidate).some((line) => keyLabel(profile, keyIndex, start, line)),
        );
        if (
          later.slice(0, nextLabel < 0 ? undefined : nextLabel + 1).some((candidate) => {
            const lines = keyLines(candidate);
            const firstLabel = lines.findIndex((line) => keyLabel(profile, keyIndex, start, line));
            return lines
              .slice(0, firstLabel < 0 ? undefined : firstLabel)
              .some(({ text, y }) => !!text.trim() && y >= 40 && y < 150);
          })
        ) {
          problems.push({ kind: "key-repeated", id: "", page: page.page });
          continuation = false;
          continue;
        }
        const boundaries = [start + profile.keyPitch - 10, start + 2 * profile.keyPitch - 10];
        add(
          profile.keyFrom + keyIndex++,
          page,
          [-Infinity, ...boundaries].flatMap((left, index) =>
            linesFromRuns(runs.filter(({ x }) => x >= left && x < (boundaries[index] ?? Infinity))),
          ),
        );
        continuation = runs.some(({ text, y }) => !!text.trim() && y >= 1000 && y < 1075);
      }
      continue;
    }
    if (
      start === undefined ||
      possible.some(({ x }) => {
        const column = Math.round((x - start) / profile.keyPitch);
        return column < 0 || column >= 3 || Math.abs(x - start - column * profile.keyPitch) >= 9;
      })
    ) {
      problems.push({ kind: "key-unexpected", id: "", page: page.page });
      continue;
    }
    for (const marker of possible.toSorted(
      (a, b) =>
        Math.round((a.x - start) / profile.keyPitch) -
          Math.round((b.x - start) / profile.keyPitch) || a.y - b.y,
    )) {
      let id = (/^(\d+\.\d+)\s+\d+$/u.exec(marker.text)?.[1] ?? marker.text).replace(/\s+/gu, "");
      if (
        profile.id === "essential-4" &&
        profile.keyFrom + keyIndex === 276 &&
        Math.abs(marker.x - start - profile.keyPitch) < 9 &&
        Math.abs(marker.y - 410.3) < 2 &&
        id.startsWith("711.")
      )
        id = `71.${id.slice(4)}`;
      const position = order.get(id);
      if (position === undefined) problems.push({ kind: "key-unexpected", id, page: page.page });
      else if (seen.has(id)) problems.push({ kind: "key-repeated", id, page: page.page });
      else if (position <= lastKey) problems.push({ kind: "key-unexpected", id, page: page.page });
      if (position !== undefined) lastKey = position;
      seen.add(id);
    }
    const boundaries = [start + profile.keyPitch - 10, start + 2 * profile.keyPitch - 10];
    const lines = [-Infinity, ...boundaries].flatMap((left, index) =>
      linesFromRuns(runs.filter(({ x }) => x >= left && x < (boundaries[index] ?? Infinity))),
    );
    add(profile.keyFrom + keyIndex++, page, lines);
    continuation = runs.some(({ text, y }) => !!text.trim() && y >= 1000 && y < 1075);
  }
  for (const id of expected)
    if (!seen.has(id) && !profile.open.includes(id)) problems.push({ kind: "key-missing", id });
  if (problems.length) return { ok: false, problems };
  const result = readMurphy(profile, logical, document, true);
  if (!result.ok)
    return {
      ok: false,
      problems: result.problems.map((problem) => ({
        ...problem,
        ...(problem.page !== undefined && { page: physical.get(problem.page) ?? problem.page }),
      })),
    };
  const units = result.pack.units.map((unit) => ({
    ...unit,
    pages: unit.pages?.map((range) => ({
      ...range,
      from: physical.get(range.from)!,
      to: physical.get(range.to)!,
    })),
    exercises: unit.exercises.map((exercise) => ({
      ...exercise,
      pages: exercise.pages?.map((range) => ({
        ...range,
        from: physical.get(range.from)!,
        to: physical.get(range.to)!,
      })),
    })),
  }));
  return { ok: true, pack: { ...result.pack, units } };
}
