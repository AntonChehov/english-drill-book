import { linesFromRuns, type TextRun } from "../lines";
import type { DocumentInfo, Line, PageText, ReadProblem, ReadResult } from "../types";
import type { MurphyProfile } from "./profiles";
import { keyContinuation, readMurphy } from "./reader";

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

function badgeEvidence(runs: readonly TextRun[], bottom: number, id: string, ordinal: number) {
  const nearby = runs.filter(({ y }) => Math.abs(y - bottom) <= 25);
  const replacements = new Map<TextRun, TextRun | undefined>();
  let count = 0;
  const [unit, exercise] = id.split(".");
  const marker = new RegExp(`^(?:${unit}\\s*\\.\\s*${exercise}|${ordinal})(?=\\s|$)`, "u");
  for (const line of linesFromRuns(nearby)) {
    if (line.x >= 110) continue;
    let remaining = line.text;
    let length = 0;
    for (;;) {
      const match = marker.exec(remaining);
      if (!match) break;
      count++;
      length += match[0].replace(/\s+/gu, "").length;
      remaining = remaining.slice(match[0].length).trimStart();
    }
    if (!length) continue;
    const group = nearby.filter(({ y }) => Math.abs(y - line.y) <= 1).toSorted((a, b) => a.x - b.x);
    for (const run of group) {
      if (length <= 0) break;
      let offset = 0;
      while (offset < run.text.length && length > 0) {
        if (!/\s/u.test(run.text[offset]!)) length--;
        offset++;
      }
      while (offset < run.text.length && /\s/u.test(run.text[offset]!)) offset++;
      const text = run.text.slice(offset);
      replacements.set(
        run,
        text
          ? {
              ...run,
              text,
              x: run.x + (run.width * offset) / run.text.length,
              width: (run.width * (run.text.length - offset)) / run.text.length,
            }
          : undefined,
      );
    }
  }
  return { count, replacements };
}

/** Locate the calibrated layout without assuming that PDF pages have one common offset. */
export function recogniseMurphy(
  profile: MurphyProfile,
  pages: readonly PageText[],
  document: DocumentInfo,
): ReadResult {
  return locateMurphy(profile, pages, document, true);
}

function locateMurphy(
  profile: MurphyProfile,
  pages: readonly PageText[],
  document: DocumentInfo,
  compareContinuations: boolean,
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
  const add = (
    number: number,
    page: (typeof sorted)[number],
    lines: readonly Line[] = linesFromRuns(page.runs),
  ) => {
    logical.push({ ...page, page: number, lines });
    physical.set(number, page.page);
  };
  const headings = profile.badges.map(() => [] as (typeof sorted)[number][]);
  for (const page of sorted) {
    const runs = page.runs.filter(({ y, size }) => y < 110 && size >= 20);
    const named = runs.flatMap((start) => {
      if (start.x >= 200 || !/^u/iu.test(start.text.trimStart())) return [];
      const text =
        linesFromRuns(runs.filter(({ x, y }) => x >= start.x && Math.abs(y - start.y) <= 1))[0]
          ?.text ?? "";
      const match = /^u\s*n\s*i\s*t\s*(\d{1,3})(?=\s|$)/iu.exec(text);
      return match ? [Number(match[1])] : [];
    });
    const numeric = linesFromRuns(runs.filter(({ x }) => x < 100))
      .filter(({ text, size }) => size >= 24 && /^\d{1,3}$/u.test(text))
      .map(({ text }) => Number(text))
      .filter((unit) => !named.includes(unit));
    for (const unit of [...named, ...numeric])
      if (headings[unit - 1]) headings[unit - 1]!.push(page);
  }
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
    const nextHeading = headings[index + 1]?.[0];
    const theoryIndex = sorted.indexOf(theory);
    const firstKey =
      index === profile.badges.length - 1
        ? sorted
            .slice(theoryIndex + 1)
            .find(
              (page) =>
                page.page > theory.page &&
                linesFromRuns(page.runs).some(
                  ({ text, x }) =>
                    /^1\s*\.\s*1(?:\s|$)/u.test(text) && Math.abs(x - profile.keyStarts[0]!) < 9,
                ),
            )
        : undefined;
    const boundary = nextHeading ?? firstKey;
    const within = sorted
      .slice(theoryIndex + 1, boundary ? sorted.indexOf(boundary) : undefined)
      .filter((page) =>
        badges.some((bottom, position) => {
          const evidence = badgeEvidence(
            page.runs,
            bottom,
            `${unit}.${position + 1}`,
            position + 1,
          );
          return (
            evidence.count > 0 &&
            page.runs.some((original) => {
              const run = evidence.replacements.has(original)
                ? evidence.replacements.get(original)
                : original;
              return (
                run &&
                run.x >= 100 &&
                run.y >= bottom - 22 &&
                run.y < (badges[position + 1] ?? 1018) - 18 &&
                !!run.text.trim()
              );
            })
          );
        }),
      );
    if (theory.page <= previous || within.length !== 1) {
      problems.push({
        kind: within.length > 1 ? "exercise-repeated" : "exercise-missing",
        id: String(unit),
      });
      continue;
    }
    const exercisePage = within[0]!;
    const replacements = new Map<TextRun, TextRun | undefined>();
    for (const [position, bottom] of badges.entries()) {
      const id = `${unit}.${position + 1}`;
      const evidence = badgeEvidence(exercisePage.runs, bottom, id, position + 1);
      for (const [run, replacement] of evidence.replacements) replacements.set(run, replacement);
      if (evidence.count !== 1)
        problems.push({
          kind: evidence.count ? "exercise-repeated" : "exercise-missing",
          id,
          page: exercisePage.page,
        });
    }
    add(unit * 2, theory);
    const taskRuns = exercisePage.runs.flatMap((run) =>
      replacements.has(run) ? (replacements.get(run) ? [replacements.get(run)!] : []) : [run],
    );
    add(
      unit * 2 + 1,
      { ...exercisePage, runs: taskRuns },
      linesFromRuns(taskRuns.filter(({ x }) => x >= 100)),
    );
    previous = exercisePage.page;
  }
  if (problems.length) return { ok: false, problems };

  let keyIndex = 0;
  let lastKey = -1;
  let continuation = false;
  const alternatives: { page: number; result: ReadResult }[] = [];
  const resolve = (result: ReadResult): ReadResult => {
    for (const alternative of alternatives) {
      if (!alternative.result.ok) continue;
      if (!result.ok) {
        result = alternative.result;
        continue;
      }
      if (JSON.stringify(alternative.result.pack) !== JSON.stringify(result.pack))
        return { ok: false, problems: [{ kind: "key-repeated", id: "", page: alternative.page }] };
      result = alternative.result;
    }
    return result;
  };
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
      if (continuation && start !== undefined) {
        const boundaries = [start + profile.keyPitch - 10, start + 2 * profile.keyPitch - 10];
        const keyPage = (candidate: (typeof sorted)[number]): PageText => ({
          ...candidate,
          page: profile.keyFrom + keyIndex,
          lines: [-Infinity, ...boundaries].flatMap((left, index) =>
            linesFromRuns(
              candidate.runs.filter(({ x }) => x >= left && x < (boundaries[index] ?? Infinity)),
            ),
          ),
        });
        const current = keyPage(page);
        if (!keyContinuation(profile, current).length) continue;
        const later = sorted.filter((candidate) => candidate.page > page.page).map(keyPage);
        const nextLabel = later.findIndex((candidate) =>
          candidate.lines.some((line) => keyLabel(profile, keyIndex, start, line)),
        );
        if (
          later
            .slice(0, nextLabel < 0 ? undefined : nextLabel + 1)
            .some((candidate) => keyContinuation(profile, candidate).length > 0)
        ) {
          problems.push({ kind: "key-repeated", id: "", page: page.page });
          continuation = false;
          continue;
        }
        if (compareContinuations) {
          alternatives.push({
            page: page.page,
            result: locateMurphy(
              profile,
              pages.filter((candidate) => candidate.page !== page.page),
              document,
              false,
            ),
          });
        }
        add(profile.keyFrom + keyIndex++, page, current.lines);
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
    continuation = true;
  }
  for (const id of expected)
    if (!seen.has(id) && !profile.open.includes(id)) problems.push({ kind: "key-missing", id });
  if (problems.length) return resolve({ ok: false, problems });
  const result = readMurphy(profile, logical, document, true);
  if (!result.ok)
    return resolve({
      ok: false,
      problems: result.problems.map((problem) => ({
        ...problem,
        ...(problem.page !== undefined && { page: physical.get(problem.page) ?? problem.page }),
      })),
    });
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
  return resolve({ ok: true, pack: { ...result.pack, units } });
}
