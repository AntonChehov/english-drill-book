import { compileKey } from "../../checking";
import type { Exercise, Pack, Unit } from "../../packs/types";
import type { DocumentInfo, Line, PageText, ReadProblem, ReadResult } from "../types";

export interface GolitsynskyProfile {
  readonly exercises: readonly [number, number];
  readonly keys: readonly [number, number];
  readonly count: number;
  readonly heading: RegExp;
  readonly unitStarts: readonly number[];
  readonly open: readonly number[];
}

export const golitsynskyProfile: GolitsynskyProfile = {
  exercises: [6, 451],
  keys: [4, 281],
  count: 567,
  heading: /^У[пn][рp]ажнение\s+(\d+)$/u,
  unitStarts: [1, 89, 102, 122, 131, 144, 163, 280, 310, 366, 377, 399, 426, 432, 463, 470, 493],
  open: [],
};

interface Entry {
  readonly from: number;
  to: number;
  readonly lines: Line[];
  readonly title: string;
}

function scan(
  pages: readonly PageText[],
  range: readonly [number, number],
  role: "exercises" | "keys",
  heading: RegExp,
  problems: ReadProblem[],
): Map<number, Entry> {
  const found = new Map<number, Entry>();
  let current: Entry | undefined;
  let rubric: string[] = [];
  for (const page of pages) {
    if (page.page < range[0] || page.page > range[1]) continue;
    for (const line of page.lines) {
      if (line.y < 60 || line.y >= 520) continue;
      const match = heading.exec(line.text.trim());
      if (match) {
        const id = Number(match[1]);
        if (found.has(id)) {
          problems.push({
            kind: role === "keys" ? "key-repeated" : "exercise-repeated",
            id: String(id),
            page: page.page,
          });
          current = undefined;
        } else {
          current = { from: page.page, to: page.page, lines: [], title: rubric.join(" ") };
          found.set(id, current);
        }
        rubric = [];
      } else if (line.size >= 16) {
        if (current) rubric = [];
        current = undefined;
        rubric.push(line.text.trim());
      } else if (current) {
        current.lines.push(line);
        current.to = page.page;
      }
    }
  }
  return found;
}

function numbered(text: string) {
  const markers = [...text.matchAll(/(?<!\S)([1-9]\d?)\.(?=\s)/gu)];
  if (markers.length < 2 || markers.some((match, index) => Number(match[1]) !== index + 1)) return;
  return {
    prefix: text.slice(0, markers[0]!.index).trim(),
    parts: markers.map((match, index) =>
      text.slice(match.index! + match[0].length, markers[index + 1]?.index).trim(),
    ),
  };
}

const joinWrapped = (text: string) =>
  text
    .replace(/(\p{L}-)\n(?=\p{Ll})/gu, "$1")
    .replace(/\s+/gu, " ")
    .trim();

function makeExercise(id: number, task: Entry, key: Entry, open: boolean): Exercise | undefined {
  const lines = task.lines.map(({ text }) => text.trim()).filter(Boolean);
  const body = lines.join("\n");
  const answer = key.lines
    .map(({ text }) => text.trim())
    .filter(Boolean)
    .join("\n");
  if (!lines[0] || lines.length < 2 || (!answer && !open)) return;
  const pages = [{ document: "exercises", from: task.from, to: task.to }];
  if (!open) {
    const questions = numbered(body);
    const answers = numbered(answer);
    if (
      questions &&
      answers &&
      questions.prefix &&
      !answers.prefix &&
      questions.parts.length === answers.parts.length &&
      questions.prefix.length <= 1000 &&
      questions.parts.every((part) => part.length > 0 && part.length <= 1000) &&
      answers.parts.every(
        (part) =>
          part.length > 0 &&
          part.length <= 500 &&
          !/[()[\]|]/u.test(part) &&
          !/(?:^|\s)\/(?:\s|$)/u.test(part) &&
          [...part].every(
            (char) => char === "\n" || (char.charCodeAt(0) >= 32 && char.charCodeAt(0) !== 127),
          ) &&
          compileKey([joinWrapped(part)]).ok,
      )
    ) {
      return {
        id: String(id),
        type: "items",
        task: questions.prefix,
        pages,
        items: questions.parts.map((prompt, index) => ({
          id: String(index + 1),
          prompt,
          accept: [joinWrapped(answers.parts[index]!)],
        })),
      };
    }
  }
  const common = { id: String(id), task: lines[0], prompt: lines.slice(1).join("\n"), pages };
  return open
    ? { ...common, type: "open", ...(answer && { sample: answer }) }
    : { ...common, type: "text", model: answer };
}

export function readGolitsynsky(
  profile: GolitsynskyProfile,
  exercises: readonly PageText[],
  keys: readonly PageText[],
  documents: { readonly exercises: DocumentInfo; readonly keys: DocumentInfo },
): ReadResult {
  const problems: ReadProblem[] = [];
  const tasks = scan(exercises, profile.exercises, "exercises", profile.heading, problems);
  const answers = scan(keys, profile.keys, "keys", profile.heading, problems);
  const units: { id: string; title: string; exercises: Exercise[] }[] = [];
  let unit: (typeof units)[number] | undefined;
  for (let id = 1; id <= profile.count; id++) {
    const task = tasks.get(id);
    const key = answers.get(id);
    if (!task) problems.push({ kind: "exercise-missing", id: String(id) });
    if (!key) problems.push({ kind: "key-missing", id: String(id) });
    if (profile.unitStarts.includes(id)) {
      if (!task?.title) problems.push({ kind: "unit-missing", id: String(id) });
      unit = { id: String(units.length + 1), title: task?.title ?? "", exercises: [] };
      units.push(unit);
    } else if (task?.title) problems.push({ kind: "unit-unexpected", id: String(id) });
    if (!task || !key || !unit) continue;
    const exercise = makeExercise(id, task, key, profile.open.includes(id));
    if (!exercise)
      problems.push({
        kind: !task.lines.length ? "exercise-empty" : "key-missing",
        id: String(id),
      });
    else unit.exercises.push(exercise);
  }
  for (const id of tasks.keys())
    if (id < 1 || id > profile.count)
      problems.push({ kind: "exercise-unexpected", id: String(id) });
  for (const id of answers.keys())
    if (id < 1 || id > profile.count) problems.push({ kind: "key-unexpected", id: String(id) });
  if (problems.length) return { ok: false, problems };
  const pack: Pack = {
    kind: "pack",
    schemaVersion: 1,
    id: "golitsynsky-9",
    version: "1.0.0",
    title: "Голицынский (9-е издание)",
    language: "en",
    instructionLanguage: "ru",
    original: false,
    source: {
      title: "Голицынский (9-е издание)",
      edition: "9",
      documents: [
        { role: "exercises", ...documents.exercises },
        { role: "keys", ...documents.keys },
      ],
    },
    units: units satisfies Unit[],
  };
  return { ok: true, pack };
}
