import { linesFromRuns } from "../lines";
import type { DocumentInfo, PageText, ReadProblem, ReadResult } from "../types";
import type { MurphyProfile } from "./profiles";
import { readMurphy } from "./reader";

/** Locate the calibrated layout without assuming that PDF pages have one common offset. */
export function recogniseMurphy(
  profile: MurphyProfile,
  pages: readonly PageText[],
  document: DocumentInfo,
): ReadResult {
  const problems: ReadProblem[] = [];
  const logical: PageText[] = [];
  const physical = new Map<number, number>();
  const sorted = pages.toSorted((a, b) => a.page - b.page);
  const expected = new Set(
    profile.badges.flatMap((badges, unit) =>
      badges.map((_, exercise) => `${unit + 1}.${exercise + 1}`),
    ),
  );
  const add = (number: number, page: PageText, lines = linesFromRuns(page.runs ?? [])) => {
    logical.push({ ...page, page: number, lines });
    physical.set(number, page.page);
  };
  let previous = 0;
  for (const [index, badges] of profile.badges.entries()) {
    const unit = index + 1;
    const headings = sorted.filter((page) =>
      (page.runs ?? []).some(({ text, x, y, size }) => {
        const heading = text.trim().replace(/\s+/gu, " ");
        return (
          y < 110 &&
          ((x < 200 && size >= 20 && new RegExp(`^unit\\s*${unit}$`, "iu").test(heading)) ||
            (x < 100 && size >= 24 && heading === String(unit)))
        );
      }),
    );
    if (headings.length !== 1) {
      problems.push({ kind: headings.length ? "unit-repeated" : "unit-missing", id: String(unit) });
      continue;
    }
    const theory = headings[0]!;
    const candidates = sorted.filter(
      (page) =>
        page.page > theory.page &&
        badges.some(
          (bottom, position) =>
            (page.runs ?? []).some(
              ({ text, x, y }) =>
                x < 110 &&
                Math.abs(y - bottom) <= 25 &&
                (text.trim() === String(position + 1) || text.trim() === `${unit}.${position + 1}`),
            ) &&
            (page.runs ?? []).some(
              ({ text, x, y }) =>
                x >= 100 &&
                y >= bottom - 22 &&
                y < (badges[position + 1] ?? 1018) - 18 &&
                !!text.trim(),
            ),
        ),
    );
    const nextHeading = sorted.find(
      (page) =>
        page.page > theory.page &&
        (page.runs ?? []).some(
          ({ text, x, y, size }) =>
            y < 110 &&
            ((x < 200 &&
              size >= 20 &&
              new RegExp(`^unit\\s*${unit + 1}$`, "iu").test(text.trim())) ||
              (x < 100 && size >= 24 && text.trim() === String(unit + 1))),
        ),
    );
    const firstKey =
      index === profile.badges.length - 1
        ? sorted.find(
            (page) =>
              page.page > theory.page &&
              (page.runs ?? []).some(
                ({ text, x }) =>
                  text.trim().replace(/\s+/gu, "") === "1.1" &&
                  Math.abs(x - profile.keyStarts[0]!) < 9,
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
      const markers = (exercisePage.runs ?? []).filter(
        ({ text, x, y }) =>
          x < 110 &&
          Math.abs(y - bottom) <= 25 &&
          (text.trim() === String(position + 1) || text.trim() === id),
      );
      if (markers.length !== 1)
        problems.push({
          kind: markers.length ? "exercise-repeated" : "exercise-missing",
          id,
          page: exercisePage.page,
        });
    }
    add(unit * 2, theory);
    add(
      unit * 2 + 1,
      exercisePage,
      linesFromRuns((exercisePage.runs ?? []).filter(({ x }) => x >= 100)),
    );
    previous = exercisePage.page;
  }
  if (problems.length) return { ok: false, problems };

  let keyIndex = 0;
  let lastKey = -1;
  let continuation = false;
  const order = new Map([...expected].map((id, index) => [id, index]));
  const seen = new Set<string>();
  for (const page of sorted.filter((item) => item.page > previous)) {
    const runs = page.runs ?? [];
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
              .filter(({ text, x, y }) => {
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
                      ((profile.keyFrom + keyIndex === 345 && Math.abs(y - 665.28) < 2) ||
                        (profile.keyFrom + keyIndex === 348 && Math.abs(y - 239.03) < 2))))
                );
              });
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
        const nextLabel = later.findIndex((candidate) =>
          (candidate.runs ?? []).some(({ text }) => /^\d+\s*\.\s*\d+$/u.test(text.trim())),
        );
        if (
          later
            .slice(0, nextLabel < 0 ? undefined : nextLabel)
            .some((candidate) =>
              (candidate.runs ?? []).some(
                ({ text, x, y }) =>
                  text.trim() &&
                  y >= 40 &&
                  y < 150 &&
                  x >= start - 10 &&
                  x < start + 3 * profile.keyPitch,
              ),
            )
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
  const result = readMurphy(profile, logical, document);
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
