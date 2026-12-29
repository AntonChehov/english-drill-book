import { compileKey } from "../../checking";
import type { Exercise, Pack, Unit } from "../../packs/types";
import { linesFromRuns, type TextRun } from "../lines";
import type { DocumentInfo, Line, PageText, ReadProblem, ReadResult } from "../types";
import type { MurphyProfile } from "./profiles";

// These headings have unreadable letters in the pinned edition's text layer.
const englishHeadings = [
  [326, 542.6, 767.5],
  [327, 54, 940.3],
  [327, 287.3, 656.3],
  [328, 541.9, 380.6],
  [337, 523.8, 790.6],
] as const;

// These numerals are answer text, not the starts of separate subcolumns.
const englishTextNumerals = [
  ["33.2", 332, 707.3, 844.2],
  ["33.4", 333, 231.2, 100.8],
  ["33.4", 333, 230.2, 183.2],
  ["61.1", 339, 103.9, 921.2],
  ["95.2", 347, 195.4, 164.5],
] as const;

function readKeys(
  profile: MurphyProfile,
  pages: readonly PageText[],
  problems: ReadProblem[],
  continuation = false,
) {
  type Segment = { page: number; band: number; runs: TextRun[] };
  const keys = new Map<string, { id: string; lines: string[]; segments: Segment[] }>();
  let current: { id: string; lines: string[]; segments: Segment[] } | undefined = continuation
    ? { id: "", lines: [], segments: [] }
    : undefined;
  if (current) keys.set("", current);
  for (const page of pages) {
    const start = profile.keyStarts[page.page - profile.keyFrom];
    if (start === undefined) continue;
    for (const line of page.lines) {
      if (line.y < 40 || line.y >= 1090) continue;
      if (
        line.y >= 1075 &&
        line.size >= 15 &&
        (line.x < 40 || line.x > 725) &&
        /^\d(?:[\d\s]*\d)?$/u.test(line.text.trim())
      )
        continue;
      const column = Math.round((line.x - start) / profile.keyPitch);
      const atColumn =
        column >= 0 && column < 3 && Math.abs(line.x - start - column * profile.keyPitch) < 9;
      const text = line.text.trim();
      const unreadableHeading =
        profile.id === "english-4" &&
        !/^\d+\s*\.\s*\d+$/u.test(text) &&
        englishHeadings.some(
          ([number, x, y]) =>
            page.page === number && Math.abs(line.x - x) < 1 && Math.abs(line.y - y) < 1,
        );
      if (atColumn && (/^u\s*n\s*[i1l!|]?\s*t\s*\d{1,3}$/iu.test(text) || unreadableHeading)) {
        current = undefined;
        continue;
      }
      // These two labels share a baseline with a separate grid number.
      const grid =
        profile.id === "english-4" &&
        ((page.page === 345 && Math.abs(line.y - 665.28) < 2) ||
          (page.page === 348 && Math.abs(line.y - 239.03) < 2))
          ? /^(\d+\.\d+)\s+\d+$/u.exec(text)
          : null;
      const label = (grid?.[1] ?? text).replace(/\s+/gu, "");
      const match = atColumn ? /^(\d+)\.(\d+)$/u.exec(label) : null;
      if (match) {
        const unit =
          profile.id === "essential-4" &&
          page.page === 276 &&
          column === 1 &&
          Math.abs(line.y - 410.3) < 2 &&
          match[1] === "711"
            ? 71
            : Number(match[1]);
        const id = `${unit}.${Number(match[2])}`;
        if (keys.has(id)) {
          problems.push({ kind: "key-repeated", id, page: page.page });
          current = undefined;
        } else {
          current = { id, lines: [], segments: [] };
          keys.set(id, current);
        }
      } else if (current) {
        const band = Math.max(0, Math.min(2, Math.floor((line.x - start + 10) / profile.keyPitch)));
        // This key ends before the neighboring printed column begins.
        if (
          profile.id === "english-4" &&
          current.id === "84.2" &&
          page.page === 344 &&
          line.x >= 535
        )
          continue;
        current.lines.push(line.text.trim());
        const left = band ? start + band * profile.keyPitch - 10 : -Infinity;
        const right = band < 2 ? start + (band + 1) * profile.keyPitch - 10 : Infinity;
        let segment = current.segments.at(-1);
        if (!segment || segment.page !== page.page || segment.band !== band) {
          segment = { page: page.page, band, runs: [] };
          current.segments.push(segment);
        }
        segment.runs.push(
          ...(page.runs ?? []).filter(
            ({ x, y }) => x >= left && x < right && Math.abs(y - line.y) <= 1,
          ),
        );
      }
    }
  }
  return keys;
}

/** Text the key reader would attach before the next key or unit boundary. */
export function keyContinuation(profile: MurphyProfile, page: PageText): readonly string[] {
  return readKeys(profile, [{ ...page, runs: [] }], [], true).get("")!.lines;
}

function columnAnchors(runs: readonly TextRun[]): number[] {
  const markers = runs.filter(({ text }) => /^([1-9]\d?)[.)]?(?:\s|$)/u.test(text.trim()));
  const anchors: number[] = [];
  for (const { x } of markers.toSorted((a, b) => a.x - b.x)) {
    if (!anchors.length || x - anchors.at(-1)! > 40) anchors.push(x);
  }
  return anchors;
}

function numbered(
  lines: readonly string[],
  allowEmpty = false,
): Map<string, string> | null | undefined {
  const items = new Map<string, string>();
  let current: string | undefined;
  for (const line of lines) {
    const match = /^([1-9]\d?)[.)]?(?:\s+(.+))?$/u.exec(line);
    if (match) {
      current = String(Number(match[1]));
      if (items.has(current)) return null;
      items.set(current, match[2] ?? "");
    } else if (current !== undefined) items.set(current, `${items.get(current)} ${line.trim()}`);
  }
  if (!items.size) return;
  if (!allowEmpty && [...items.values()].some((value) => !value.trim())) return null;
  if (allowEmpty) for (const [id, value] of items) if (!value.trim()) items.set(id, "…");
  return items;
}

function numberedKey(
  segments: readonly { page: number; runs: readonly TextRun[] }[],
  profile: MurphyProfile,
  id: string,
): Map<string, string> | null | undefined {
  const lines = segments.flatMap(({ page, runs }) => {
    const unique = [...new Set(runs)];
    const anchors = columnAnchors(
      unique.filter(
        (run) =>
          profile.id !== "english-4" ||
          !englishTextNumerals.some(
            ([exercise, number, x, y]) =>
              id === exercise &&
              page === number &&
              Math.abs(run.x - x) < 1 &&
              Math.abs(run.y - y) < 1,
          ),
      ),
    );
    return (anchors.length ? anchors : [Number.NEGATIVE_INFINITY]).flatMap((anchor, index) =>
      linesFromRuns(
        unique.filter(
          ({ x }) =>
            x >= (index === 0 ? -Infinity : anchor - 10) &&
            x < (anchors[index + 1] ?? Infinity) - 10,
        ),
      ).map(({ text, x, y }) =>
        // This indented line starts with a numeral but continues the preceding answer.
        profile.id === "english-4" &&
        id === "120.1" &&
        page === 352 &&
        Math.abs(x - 328.2) < 1 &&
        Math.abs(y - 837.4) < 1
          ? ` ${text}`
          : text,
      ),
    );
  });
  return numbered(lines);
}

function numberedColumns(
  runs: readonly TextRun[],
  anchors: readonly number[],
  from: number,
  to: number,
  allowEmpty = false,
): Map<string, string> | undefined {
  const result = new Map<string, string>();
  for (const [index, anchor] of anchors.entries()) {
    const column = runs.filter(
      ({ x, y }) =>
        x >= anchor - 10 && x < (anchors[index + 1] ?? Infinity) - 10 && y >= from && y < to,
    );
    const items = numbered(
      linesFromRuns(column).map(({ text }) => text),
      allowEmpty,
    );
    if (!items) return;
    for (const [id, value] of items) {
      if (result.has(id)) return;
      result.set(id, value);
    }
  }
  return result;
}

function pairedColumns(
  runs: readonly TextRun[],
  anchors: readonly number[],
): Map<string, string> | undefined {
  if (anchors.length !== 2 || anchors[1]! - anchors[0]! < 250) return;
  const boundary = (anchors[0]! + anchors[1]!) / 2;
  const left = numberedColumns(
    runs.filter(({ x }) => x < boundary),
    [anchors[0]!],
    0,
    1000,
    true,
  );
  const right = numberedColumns(
    runs.filter(({ x }) => x >= boundary),
    [anchors[1]!],
    0,
    1000,
    true,
  );
  if (
    !left ||
    !right ||
    left.size !== right.size ||
    [...left.keys()].some((key) => !right.has(key))
  )
    return;
  return new Map([...left].map(([key, value]) => [key, `${value} — ${right.get(key)!}`]));
}

function taskLines(lines: readonly Line[], from: number, to: number): string[] {
  return lines
    .filter(({ x, y }) => x >= 100 && y >= from - 22 && y < to - 18 && y < 1000)
    .map(({ text }) => text.trim())
    .filter(Boolean);
}

function workedExample(
  prompt: string,
  questions: ReadonlyMap<string, string>,
  answers: ReadonlyMap<string, string>,
  templateAllowed: boolean,
): boolean {
  const gap = /[_…＿□]+|\.{3,}/gu;
  if (gap.test(prompt)) return false;
  if (/^(?:solved\s+)?example(?:\b|:)/iu.test(prompt)) return true;
  if (!templateAllowed) return false;
  for (const id of answers.keys()) {
    const sibling = questions.get(id);
    if (!sibling) continue;
    gap.lastIndex = 0;
    const match = gap.exec(sibling);
    if (!match || gap.exec(sibling)) continue;
    const before = sibling.slice(0, match.index);
    const after = sibling.slice(match.index + match[0].length);
    if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) continue;
    if (!prompt.startsWith(before) || !prompt.endsWith(after)) continue;
    if (prompt.length < before.length + after.length) continue;
    if (prompt.slice(before.length, prompt.length - after.length).trim()) return true;
  }
  return false;
}

function matchingIds(
  questions: Map<string, string>,
  answers: Map<string, string>,
  requireNumberedKeys: boolean,
): string[] | undefined {
  const numbers = [...answers.keys()].map(Number);
  const first = Math.min(...numbers);
  const last = Math.max(...numbers);
  const examples = Array.from({ length: first - 1 }, (_, index) => String(index + 1));
  // A matching completed template is evidence only for a single leading example.
  if (
    examples.some(
      (key) =>
        !questions.has(key) ||
        (requireNumberedKeys &&
          !workedExample(
            questions.get(key)!,
            questions,
            answers,
            examples.length === 1 && key === "1",
          )),
    )
  )
    return;
  if (numbers.length !== last - first + 1) return;
  if (numbers.some((value) => !questions.has(String(value)))) return;
  const extras = [...questions.keys()].map(Number).filter((value) => value > last);
  if (extras.includes(last + 1) || extras.some((value) => extras.includes(value + 1))) return;
  return [...questions.keys()].filter((key) => Number(key) >= first && Number(key) <= last);
}

export function readMurphy(
  profile: MurphyProfile,
  pages: readonly PageText[],
  document: DocumentInfo,
  requireNumberedKeys = false,
): ReadResult {
  const problems: ReadProblem[] = [];
  const keys = readKeys(profile, pages, problems);
  const expected = new Set<string>();
  const units: Unit[] = profile.badges.map((badges, index) => {
    const unit = index + 1;
    const pageNumber = unit * 2 + 1;
    const page = pages.find((candidate) => candidate.page === pageNumber);
    const exercises: Exercise[] = [];
    badges.forEach((bottom, position) => {
      const id = `${unit}.${position + 1}`;
      expected.add(id);
      const end = badges[position + 1] ?? 1018;
      const lines = taskLines(page?.lines ?? [], bottom, end);
      const answer = keys.get(id)?.lines.join("\n").trim();
      const open = profile.open.includes(id);
      if (!lines.length) problems.push({ kind: "exercise-empty", id, page: pageNumber });
      if (!answer && !open) problems.push({ kind: "key-missing", id });
      if (!lines.length || (!answer && !open)) return;
      const common = {
        id,
        task: lines[0]!,
        prompt: lines.slice(1).join("\n"),
        pages: [{ document: "book", from: pageNumber, to: pageNumber }],
      };
      if (!open && profile.manualKeys.includes(id)) {
        exercises.push({ ...common, type: "text", model: answer! });
        return;
      }
      const taskRuns = (page?.runs ?? []).filter(
        ({ x, y }) => x >= 100 && y >= bottom - 22 && y < end - 18 && y < 1000,
      );
      // These two printed columns contain other numerals that are not item markers.
      const taskAnchors =
        profile.id === "essential-4" && id === "103.2"
          ? [118.48, 428.49]
          : columnAnchors(taskRuns.filter(({ y }) => y >= bottom));
      const questionCandidates = [
        profile.id === "english-4" && id === "1.1"
          ? pairedColumns(taskRuns, taskAnchors)
          : undefined,
        taskAnchors.length ? numberedColumns(taskRuns, taskAnchors, 0, 1000, true) : undefined,
        numbered(lines.slice(1)),
        numbered(lines.slice(1), true),
      ].filter((candidate) => candidate instanceof Map);
      const keyLines = numbered(keys.get(id)?.lines ?? []);
      const keyRuns = numberedKey(keys.get(id)?.segments ?? [], profile, id);
      const answerCandidates = (keyRuns === undefined ? [keyLines] : [keyRuns]).filter(
        (candidate) => candidate instanceof Map,
      );
      if (
        !open &&
        (keyRuns === null ||
          (keyRuns === undefined && keyLines === null) ||
          (requireNumberedKeys &&
            questionCandidates.length > 0 &&
            answerCandidates.length === 0 &&
            !profile.selfCheck.includes(id)))
      ) {
        problems.push({ kind: "key-mismatch", id });
        return;
      }
      if (!open && questionCandidates.length && answerCandidates.length) {
        for (const questions of questionCandidates)
          for (const answers of answerCandidates) {
            const questionIds = matchingIds(questions, answers, requireNumberedKeys);
            if (!questionIds) continue;
            if (!questionIds.every((key) => compileKey([answers.get(key)!]).ok)) {
              exercises.push({ ...common, type: "text", model: answer! });
              return;
            }
            exercises.push({
              id,
              type: "items",
              task: lines[0]!,
              pages: common.pages,
              items: questionIds.map((key) => ({
                id: key,
                prompt: questions.get(key)!,
                accept: [answers.get(key)!],
              })),
            });
            return;
          }
        if (profile.selfCheck.includes(id))
          exercises.push({ ...common, type: "text", model: answer! });
        else problems.push({ kind: "key-mismatch", id });
        return;
      }
      exercises.push(
        open
          ? { ...common, type: "open", ...(answer && { sample: answer }) }
          : { ...common, type: "text", model: answer! },
      );
    });
    return {
      id: String(unit),
      title:
        linesFromRuns(
          (pages.find((candidate) => candidate.page === unit * 2)?.runs ?? []).filter(
            ({ x, y, size }) => (requireNumberedKeys || x >= 100) && y <= 85 && size >= 24.5,
          ),
        )
          .map(({ text, x }) =>
            requireNumberedKeys && x < 100 ? text.replace(/^\d+(?:\s+|$)/u, "") : text,
          )
          .filter(Boolean)
          .join(" ") || `Unit ${unit}`,
      pages: [{ document: "book", from: unit * 2, to: pageNumber }],
      exercises,
    };
  });
  for (const id of keys.keys())
    if (!expected.has(id)) problems.push({ kind: "key-unexpected", id });
  if (problems.length) return { ok: false, problems };
  const pack: Pack = {
    kind: "pack",
    schemaVersion: 1,
    id: profile.id,
    version: "1.0.0",
    title: profile.title,
    language: "en",
    original: false,
    source: { title: profile.title, edition: "4", documents: [{ role: "book", ...document }] },
    units,
  };
  return { ok: true, pack };
}
